import 'server-only'

import type { Payload } from 'payload'

import { relationId } from '@/shared/lib/payload'
import { monthAtRestaurant } from '@/shared/lib/time'

import {
     type AdjustMode,
     adjustmentLine,
     averageCostAfter,
     nextReceiptNumber,
     receiptPrefix,
     roundQty,
     roundUsd,
} from '../logic/stock'

import { type Scope, type Who, writeMovement } from './stock-writes'

export type AdjustStockResult =
     { ok: true; changed: boolean } | { ok: false; error: 'notFound' | 'generic' }

/**
 * A stock adjustment at this branch (spec §1.6): add, remove, waste or count one item at one
 * location, with a reason. Checks first that both belong here (the item to the organization and in
 * use, the location to this branch); then the ledger line and the level, together — all saved or
 * none. A count equal to what is on hand changes nothing. Callers check who may do it.
 */
export async function adjustStock(
     payload: Payload,
     scope: Scope,
     input: { item: number; location: number; mode: AdjustMode; quantity: number; reason: string },
     who: Who,
     now = new Date(),
): Promise<AdjustStockResult> {
     const [item, location] = await Promise.all([
          payload
               .findByID({
                    collection: 'stock-items',
                    id: input.item,
                    depth: 0,
                    overrideAccess: true,
               })
               .catch(() => null),
          payload
               .findByID({
                    collection: 'stock-locations',
                    id: input.location,
                    depth: 0,
                    overrideAccess: true,
               })
               .catch(() => null),
     ])
     if (
          !item ||
          relationId(item.tenant) !== scope.organizationId ||
          item.status === 'archived' ||
          !location ||
          relationId(location.tenant) !== scope.organizationId ||
          relationId(location.outlet) !== scope.outletId ||
          location.status === 'archived'
     ) {
          return { ok: false, error: 'notFound' }
     }

     // Twice at most: two adjustments of a new item at once may both try to create its level
     for (let attempt = 0; attempt < 2; attempt++) {
          const transactionID = await payload.db.beginTransaction()
          const req = transactionID != null ? { transactionID } : undefined
          try {
               const { docs } = await payload.find({
                    collection: 'stock-levels',
                    where: { item: { equals: item.id }, location: { equals: location.id } },
                    limit: 1,
                    pagination: false,
                    depth: 0,
                    overrideAccess: true,
                    req,
               })
               const level = docs[0] ? { id: docs[0].id, quantity: docs[0].quantity } : null
               const line = adjustmentLine(input.mode, input.quantity, level?.quantity ?? 0, !level)
               if (!line) {
                    if (transactionID != null) await payload.db.commitTransaction(transactionID)
                    return { ok: true, changed: false }
               }
               await writeMovement(payload, req, {
                    scope,
                    item: { id: item.id },
                    unitCost: item.averageCost,
                    location: location.id,
                    kind: line.kind,
                    quantity: line.quantity,
                    reason: input.reason || null,
                    who,
                    at: now.toISOString(),
                    level,
               })
               if (transactionID != null) await payload.db.commitTransaction(transactionID)
               return { ok: true, changed: true }
          } catch (error) {
               if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
               if (attempt === 1) {
                    payload.logger.error({ err: error, msg: 'Inventory: adjusting stock failed' })
               }
          }
     }
     return { ok: false, error: 'generic' }
}

export type ReceiveGoodsResult =
     { ok: true; number: string } | { ok: false; error: 'notFound' | 'generic' }

/**
 * Goods received at this branch (spec §3.5, §4.1): one delivery into one location — each line in
 * buying units at its cost per buying unit. Saves the receipt (GRN-…), a `receive` ledger line per
 * item (in base units, at the delivery's cost) with its level, and each item's new average cost —
 * all in one transaction, or nothing. Items must be in use and of this organization, the location
 * of this branch. Callers check who may do it.
 */
export async function receiveGoods(
     payload: Payload,
     scope: Scope & { organizationCode: string },
     input: {
          location: number
          supplier: string
          invoiceRef: string
          lines: { item: number; quantity: number; cost: number }[]
     },
     who: Who,
     now = new Date(),
): Promise<ReceiveGoodsResult> {
     const [location, items] = await Promise.all([
          payload
               .findByID({
                    collection: 'stock-locations',
                    id: input.location,
                    depth: 0,
                    overrideAccess: true,
               })
               .catch(() => null),
          payload.find({
               collection: 'stock-items',
               where: {
                    tenant: { equals: scope.organizationId },
                    status: { not_equals: 'archived' },
                    id: { in: input.lines.map((l) => l.item) },
               },
               pagination: false,
               depth: 0,
               overrideAccess: true,
          }),
     ])
     if (
          !location ||
          relationId(location.tenant) !== scope.organizationId ||
          relationId(location.outlet) !== scope.outletId ||
          location.status === 'archived' ||
          items.docs.length !== new Set(input.lines.map((l) => l.item)).size
     ) {
          return { ok: false, error: 'notFound' }
     }
     const itemById = new Map(items.docs.map((i) => [i.id, i]))
     const lines = input.lines.map((l) => {
          const item = itemById.get(l.item)!
          return {
               item,
               quantity: l.quantity,
               cost: l.cost,
               baseQuantity: roundQty(l.quantity * item.buyFactor),
               baseCost: item.buyFactor > 0 ? l.cost / item.buyFactor : l.cost,
          }
     })
     const total = roundUsd(lines.reduce((sum, l) => sum + l.quantity * l.cost, 0))
     const prefix = receiptPrefix(scope.organizationCode, monthAtRestaurant(now))
     const at = now.toISOString()

     // A few times: two deliveries saved at once may pick the same number, or create the same level
     for (let attempt = 0; attempt < 3; attempt++) {
          const transactionID = await payload.db.beginTransaction()
          const req = transactionID != null ? { transactionID } : undefined
          try {
               const { docs: last } = await payload.find({
                    collection: 'stock-receipts',
                    where: {
                         tenant: { equals: scope.organizationId },
                         number: { contains: prefix },
                    },
                    select: { number: true },
                    sort: '-number',
                    limit: 1,
                    pagination: false,
                    depth: 0,
                    overrideAccess: true,
                    req,
               })
               const number = nextReceiptNumber(last[0]?.number, prefix)
               await payload.create({
                    collection: 'stock-receipts',
                    data: {
                         tenant: scope.organizationId,
                         outlet: scope.outletId,
                         number,
                         location: location.id,
                         supplier: input.supplier || null,
                         invoiceRef: input.invoiceRef || null,
                         lines: lines.map((l) => ({
                              item: l.item.id,
                              quantity: l.quantity,
                              cost: l.cost,
                              baseQuantity: l.baseQuantity,
                              buyUnit: l.item.buyUnit ?? null,
                         })),
                         total,
                         status: 'received',
                         receivedAt: at,
                         by: who.by,
                         staff: who.staff,
                    },
                    depth: 0,
                    overrideAccess: true,
                    req,
               })
               for (const line of lines) {
                    // On hand across the organization (the average cost is the organization's)
                    const { docs: levels } = await payload.find({
                         collection: 'stock-levels',
                         where: {
                              tenant: { equals: scope.organizationId },
                              item: { equals: line.item.id },
                         },
                         pagination: false,
                         depth: 0,
                         overrideAccess: true,
                         req,
                    })
                    const onHand = levels.reduce((sum, l) => sum + l.quantity, 0)
                    const here = levels.find((l) => relationId(l.location) === location.id)
                    await writeMovement(payload, req, {
                         scope,
                         item: { id: line.item.id },
                         unitCost: Math.round(line.baseCost * 1e6) / 1e6,
                         location: location.id,
                         kind: 'receive',
                         quantity: line.baseQuantity,
                         reason: number,
                         who,
                         at,
                         level: here ? { id: here.id, quantity: here.quantity } : null,
                    })
                    await payload.update({
                         collection: 'stock-items',
                         id: line.item.id,
                         data: {
                              averageCost: averageCostAfter(
                                   onHand,
                                   line.item.averageCost,
                                   line.baseQuantity,
                                   line.baseCost,
                              ),
                         },
                         depth: 0,
                         overrideAccess: true,
                         req,
                    })
               }
               if (transactionID != null) await payload.db.commitTransaction(transactionID)
               return { ok: true, number }
          } catch (error) {
               if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
               if (attempt === 2) {
                    payload.logger.error({ err: error, msg: 'Inventory: receiving goods failed' })
               }
          }
     }
     return { ok: false, error: 'generic' }
}
