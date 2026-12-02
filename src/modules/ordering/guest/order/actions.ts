'use server'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import type { TableSession } from '@/payload-types'

import { ORDER_LIMITS } from '../../collections/orders/constants'
import { SERVER_WRITE } from '../../collections/server-write'
import { SESSION_STALE_HOURS } from '../../collections/table-sessions/constants'
import { nextSequence, orderDay, orderNumber, orderPrefix } from '../../logic/numbers'
import { priceLines } from '../../logic/price-lines'
import { orderTotals, taxSettingsOf } from '../../logic/totals'
import { findTableEntry } from '../../server/table-entry'
import { loadTableMenu } from '../../server/table-menu'
import { closeVisit, findCurrentVisit, openVisit, type TableRef } from '../../server/visits'
import type { OrderingErrorCode } from '../../validation/errors'
import { placeOrderSchema } from '../../validation/order.schema'

export type PlaceOrderResult =
     { ok: true; number: string } | { ok: false; error: OrderingErrorCode }

/** Ends an abandoned visit (best effort: a failure here must not stop the new order) */
async function closeStaleVisit(payload: Payload, session: TableSession) {
     try {
          await closeVisit(payload, session, {
               by: `Auto · nothing for ${SESSION_STALE_HOURS} h`,
               overrideAccess: true,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Ordering: closing a stale visit failed' })
     }
}

/**
 * Staff may have pressed "Close table" while this order was being saved: an order on a visit that
 * is now closed moves to the table's live visit (or a new one), so it is never lost from the
 * guest's page, the floor plan or the bill.
 */
async function keepOnLiveVisit(
     payload: Payload,
     ref: TableRef,
     tableLabel: string,
     orderId: number,
     sessionId: number,
) {
     const session = await payload.findByID({
          collection: 'table-sessions',
          id: sessionId,
          depth: 0,
          overrideAccess: true,
     })
     if (session.status !== 'closed') return
     const { current } = await findCurrentVisit(payload, ref)
     const live = current ?? (await openVisit(payload, ref, tableLabel))
     await payload.update({
          collection: 'orders',
          id: orderId,
          data: { session: live.id },
          depth: 0,
          overrideAccess: true,
          context: SERVER_WRITE,
     })
}

/** Saving can clash with another order taking the same number at the same moment: try again */
const NUMBER_ATTEMPTS = 3

/**
 * The guest's "Send order" (guide flow 4: the order is created as Pending). Public — the QR code's
 * secret key is the permission. The server checks everything itself: the table, the restaurant is
 * open, each dish is on this table's menu now and not sold out, the choices, and the prices
 * (database prices, never the phone's). Joins the table's current visit, or starts one.
 */
export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
     const parsed = placeOrderSchema.safeParse(input)
     if (!parsed.success) {
          return {
               ok: false,
               error: parsed.error.issues.some((i) => i.path[0] === 'lines')
                    ? 'emptyCart'
                    : 'generic',
          }
     }
     const { org, table: label, key, lines, note } = parsed.data
     const payload = await getPayload({ config })

     const entry = await findTableEntry(payload, { orgSlug: org, label, key })
     if (entry.kind === 'notFound' || entry.kind === 'invalid')
          return { ok: false, error: 'invalidTable' }
     if (entry.kind === 'unavailable') return { ok: false, error: 'unavailable' }
     const { organization, outlet, table } = entry
     const tenant = { tenant: { equals: organization.id } }

     // Anti-spam: a few orders per table in a short time
     const since = new Date(Date.now() - ORDER_LIMITS.burstMinutes * 60_000).toISOString()
     const { totalDocs: recent } = await payload.count({
          collection: 'orders',
          where: { ...tenant, table: { equals: table.id }, placedAt: { greater_than: since } },
          overrideAccess: true,
     })
     if (recent >= ORDER_LIMITS.burst) return { ok: false, error: 'tooMany' }

     const { dishes } = await loadTableMenu(payload, organization.id, table)
     const priced = priceLines(lines, dishes)
     if (!priced.ok) return priced
     const totals = orderTotals(priced.lines, taxSettingsOf(outlet.taxes))

     try {
          const now = new Date()
          // The table's current visit, or a new one. A visit left abandoned for hours (staff
          // forgot "Close table") is over: close it, so these guests start their own and never
          // see the previous guests' orders.
          const ref = { organizationId: organization.id, outletId: outlet.id, tableId: table.id }
          const { current, stale } = await findCurrentVisit(payload, ref)
          for (const old of stale) await closeStaleVisit(payload, old)
          const session = current ?? (await openVisit(payload, ref, table.label, now))

          const day = orderDay(now)
          for (let attempt = 1; ; attempt++) {
               const today = await payload.find({
                    collection: 'orders',
                    where: {
                         ...tenant,
                         outlet: { equals: outlet.id },
                         number: { like: orderPrefix(day) },
                    },
                    select: { number: true },
                    pagination: false,
                    depth: 0,
                    overrideAccess: true,
               })
               const number = orderNumber(
                    day,
                    nextSequence(
                         today.docs.map((o) => o.number),
                         day,
                    ),
               )
               try {
                    const order = await payload.create({
                         collection: 'orders',
                         data: {
                              tenant: organization.id,
                              outlet: outlet.id,
                              table: table.id,
                              session: session.id,
                              number,
                              status: 'pending',
                              source: 'qr',
                              note,
                              items: priced.lines,
                              ...totals,
                              placedAt: now.toISOString(),
                              activity: [
                                   {
                                        at: now.toISOString(),
                                        status: 'pending',
                                        by: `Guest · ${table.label}`,
                                   },
                              ],
                         },
                         // Public: the guest has no account — the QR key was checked above
                         overrideAccess: true,
                         context: SERVER_WRITE,
                    })
                    await keepOnLiveVisit(payload, ref, table.label, order.id, session.id)
                    return { ok: true, number }
               } catch (error) {
                    if (attempt >= NUMBER_ATTEMPTS) throw error
               }
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Ordering: placing an order failed' })
          return { ok: false, error: 'generic' }
     }
}
