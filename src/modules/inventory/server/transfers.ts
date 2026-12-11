import 'server-only'

import type { Payload } from 'payload'

import { relationId } from '@/shared/lib/payload'
import { monthAtRestaurant } from '@/shared/lib/time'

import { nextReceiptNumber, roundQty, transferPrefix } from '../logic/stock'
import { levelOf, type Req, type Scope, type Who, writeMovement } from './stock-writes'

export type TransferResult =
     | { ok: true; number: string; received: boolean }
     | { ok: false; error: 'notFound' | 'sameLocation' | 'generic' }

type Read = { depth: 0; overrideAccess: true }
const read: Read = { depth: 0, overrideAccess: true }

/** A location of this organization still in use, or null */
async function activeLocation(payload: Payload, id: number, organizationId: number) {
     const location = await payload
          .findByID({ collection: 'stock-locations', id, ...read })
          .catch(() => null)
     return location &&
          relationId(location.tenant) === organizationId &&
          location.status !== 'archived'
          ? location
          : null
}

/** One ledger line + its level, the level read inside the transaction */
async function move(
     payload: Payload,
     req: Req,
     line: {
          scope: Scope
          item: { id: number; averageCost: number }
          location: number
          kind: 'transfer_out' | 'transfer_in'
          quantity: number
          reason: string
          who: Who
          at: string
     },
) {
     await writeMovement(payload, req, {
          scope: line.scope,
          item: { id: line.item.id },
          unitCost: line.item.averageCost,
          location: line.location,
          kind: line.kind,
          quantity: line.quantity,
          reason: line.reason,
          who: line.who,
          at: line.at,
          level: await levelOf(payload, req, line.item.id, line.location),
     })
}

/**
 * Send stock from a location of THIS branch (spec §3.6, §4.2): to another location of this branch —
 * moved at once (`transfer_out` + `transfer_in`, received) — or of another branch of the
 * organization — `transfer_out` now, the other branch receives it later. Numbered TRF-…; all saved
 * or nothing. Stock may go below zero (like sales). Callers check who may do it.
 */
export async function sendTransfer(
     payload: Payload,
     scope: Scope & { organizationCode: string },
     input: { from: number; to: number; note: string; lines: { item: number; quantity: number }[] },
     who: Who,
     now = new Date(),
): Promise<TransferResult> {
     if (input.from === input.to) return { ok: false, error: 'sameLocation' }
     const [from, to, items] = await Promise.all([
          activeLocation(payload, input.from, scope.organizationId),
          activeLocation(payload, input.to, scope.organizationId),
          payload.find({
               collection: 'stock-items',
               where: {
                    tenant: { equals: scope.organizationId },
                    status: { not_equals: 'archived' },
                    id: { in: input.lines.map((l) => l.item) },
               },
               pagination: false,
               ...read,
          }),
     ])
     const toOutlet = to ? relationId(to.outlet) : null
     if (
          !from ||
          !to ||
          !toOutlet ||
          relationId(from.outlet) !== scope.outletId ||
          items.docs.length !== new Set(input.lines.map((l) => l.item)).size
     ) {
          return { ok: false, error: 'notFound' }
     }
     const itemById = new Map(items.docs.map((i) => [i.id, i]))
     const here = toOutlet === scope.outletId
     const at = now.toISOString()
     const prefix = transferPrefix(scope.organizationCode, monthAtRestaurant(now))

     // A few times: two transfers saved at once may pick the same number, or create the same level
     for (let attempt = 0; attempt < 3; attempt++) {
          const transactionID = await payload.db.beginTransaction()
          const req = transactionID != null ? { transactionID } : undefined
          try {
               const { docs: last } = await payload.find({
                    collection: 'stock-transfers',
                    where: {
                         tenant: { equals: scope.organizationId },
                         number: { contains: prefix },
                    },
                    select: { number: true },
                    sort: '-number',
                    limit: 1,
                    pagination: false,
                    ...read,
                    req,
               })
               const number = nextReceiptNumber(last[0]?.number, prefix)
               await payload.create({
                    collection: 'stock-transfers',
                    data: {
                         tenant: scope.organizationId,
                         outlet: scope.outletId,
                         number,
                         from: from.id,
                         toOutlet,
                         to: to.id,
                         lines: input.lines.map((l) => ({
                              item: l.item,
                              sent: l.quantity,
                              received: here ? l.quantity : null,
                         })),
                         status: here ? 'received' : 'sent',
                         note: input.note || null,
                         sentAt: at,
                         by: who.by,
                         staff: who.staff,
                         ...(here
                              ? { receivedAt: at, receivedBy: who.by, receivedStaff: who.staff }
                              : {}),
                    },
                    ...read,
                    req,
               })
               for (const l of input.lines) {
                    const item = itemById.get(l.item)!
                    const line = { item, reason: number, who, at }
                    await move(payload, req, {
                         ...line,
                         scope,
                         location: from.id,
                         kind: 'transfer_out',
                         quantity: -l.quantity,
                    })
                    if (here)
                         await move(payload, req, {
                              ...line,
                              scope,
                              location: to.id,
                              kind: 'transfer_in',
                              quantity: l.quantity,
                         })
               }
               if (transactionID != null) await payload.db.commitTransaction(transactionID)
               return { ok: true, number, received: here }
          } catch (error) {
               if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
               if (attempt === 2)
                    payload.logger.error({
                         err: error,
                         msg: 'Inventory: sending a transfer failed',
                    })
          }
     }
     return { ok: false, error: 'generic' }
}

type Settled = { ok: true } | { ok: false; error: 'notFound' | 'generic' }

/** A transfer still on its way, if `outlet` is the branch named by `side` */
async function openTransfer(
     payload: Payload,
     id: number,
     scope: Scope,
     side: 'outlet' | 'toOutlet',
     req?: Req,
) {
     const transfer = await payload
          .findByID({ collection: 'stock-transfers', id, ...read, req })
          .catch(() => null)
     return transfer &&
          relationId(transfer.tenant) === scope.organizationId &&
          relationId(transfer[side]) === scope.outletId &&
          transfer.status === 'sent'
          ? transfer
          : null
}

/** The transfer's items (archived ones too: they were sent) */
async function itemsOf(payload: Payload, ids: number[], req: Req) {
     const { docs } = await payload.find({
          collection: 'stock-items',
          where: { id: { in: ids } },
          pagination: false,
          ...read,
          req,
     })
     return new Map(docs.map((i) => [i.id, i]))
}

/**
 * THIS branch receives a transfer sent to it (spec §4.2): what arrived of each line (default: what
 * was sent; less = a shortfall, kept on the transfer) goes into its location as `transfer_in` lines.
 * Once only; all saved or nothing.
 */
export async function receiveTransfer(
     payload: Payload,
     scope: Scope,
     input: { id: number; received: { item: number; quantity: number }[] },
     who: Who,
     now = new Date(),
): Promise<Settled> {
     for (let attempt = 0; attempt < 2; attempt++) {
          const transactionID = await payload.db.beginTransaction()
          const req = transactionID != null ? { transactionID } : undefined
          try {
               const transfer = await openTransfer(payload, input.id, scope, 'toOutlet', req)
               const to = transfer ? relationId(transfer.to) : null
               if (!transfer || !to) {
                    if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
                    return { ok: false, error: 'notFound' }
               }
               const lines = transfer.lines ?? []
               const arrived = new Map(input.received.map((r) => [r.item, r.quantity]))
               const items = await itemsOf(
                    payload,
                    lines.flatMap((l) => relationId(l.item) ?? []),
                    req,
               )
               const at = now.toISOString()
               const settled = lines.map((l) => {
                    const item = relationId(l.item)!
                    const quantity = roundQty(
                         Math.min(Math.max(arrived.get(item) ?? l.sent, 0), l.sent),
                    )
                    return { item, sent: l.sent, received: quantity }
               })
               for (const l of settled) {
                    const item = items.get(l.item)
                    if (!item || l.received <= 0) continue
                    await move(payload, req, {
                         scope,
                         item,
                         location: to,
                         kind: 'transfer_in',
                         quantity: l.received,
                         reason: transfer.number,
                         who,
                         at,
                    })
               }
               await payload.update({
                    collection: 'stock-transfers',
                    id: transfer.id,
                    data: {
                         lines: settled,
                         status: 'received',
                         receivedAt: at,
                         receivedBy: who.by,
                         receivedStaff: who.staff,
                    },
                    ...read,
                    req,
               })
               if (transactionID != null) await payload.db.commitTransaction(transactionID)
               return { ok: true }
          } catch (error) {
               if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
               if (attempt === 1)
                    payload.logger.error({
                         err: error,
                         msg: 'Inventory: receiving a transfer failed',
                    })
          }
     }
     return { ok: false, error: 'generic' }
}

/**
 * THIS branch takes back a transfer it sent that was not received yet: what was sent goes back into
 * the sending location (`transfer_in`, "… cancelled"). All saved or nothing.
 */
export async function cancelTransfer(
     payload: Payload,
     scope: Scope,
     id: number,
     who: Who,
     now = new Date(),
): Promise<Settled> {
     for (let attempt = 0; attempt < 2; attempt++) {
          const transactionID = await payload.db.beginTransaction()
          const req = transactionID != null ? { transactionID } : undefined
          try {
               const transfer = await openTransfer(payload, id, scope, 'outlet', req)
               const from = transfer ? relationId(transfer.from) : null
               if (!transfer || !from) {
                    if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
                    return { ok: false, error: 'notFound' }
               }
               const lines = transfer.lines ?? []
               const items = await itemsOf(
                    payload,
                    lines.flatMap((l) => relationId(l.item) ?? []),
                    req,
               )
               const at = now.toISOString()
               for (const l of lines) {
                    const item = items.get(relationId(l.item) ?? -1)
                    if (!item) continue
                    await move(payload, req, {
                         scope,
                         item,
                         location: from,
                         kind: 'transfer_in',
                         quantity: l.sent,
                         reason: `${transfer.number} ✕`,
                         who,
                         at,
                    })
               }
               await payload.update({
                    collection: 'stock-transfers',
                    id: transfer.id,
                    data: { status: 'cancelled' },
                    ...read,
                    req,
               })
               if (transactionID != null) await payload.db.commitTransaction(transactionID)
               return { ok: true }
          } catch (error) {
               if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
               if (attempt === 1)
                    payload.logger.error({
                         err: error,
                         msg: 'Inventory: cancelling a transfer failed',
                    })
          }
     }
     return { ok: false, error: 'generic' }
}
