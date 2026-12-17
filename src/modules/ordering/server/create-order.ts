import 'server-only'

import type { Payload } from 'payload'

import type { Organization, Outlet, Table, TableSession } from '@/payload-types'

import type { OrderSource, OrderStatus, OrderType } from '../collections/orders/constants'
import { SERVER_WRITE } from '../collections/server-write'
import { STATUS_TIME_FIELD } from '../logic/lifecycle'
import { SESSION_STALE_HOURS } from '../collections/table-sessions/constants'
import { nextSequence, orderDay, orderNumber, orderPrefix } from '../logic/numbers'
import type { PricedLine } from '../logic/price-lines'
import { orderTotals, type TaxSettings, taxesFor, taxSettingsOf } from '../logic/totals'
import { closeVisit, findCurrentVisit, openTakeaway, openVisit, type TableRef } from './visits'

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

/** A takeaway whose order couldn't be saved: close its empty visit (best effort) */
async function closeEmptyTakeaway(payload: Payload, session: TableSession) {
     try {
          await payload.update({
               collection: 'table-sessions',
               id: session.id,
               data: { status: 'closed', closedAt: new Date().toISOString() },
               depth: 0,
               overrideAccess: true,
               context: SERVER_WRITE,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Ordering: closing an empty takeaway failed' })
     }
}

/** Saving can clash with another order taking the same number at the same moment: try again */
const NUMBER_ATTEMPTS = 3

/**
 * How far the kitchen got with an order made with no internet (the offline POS's Kitchen tab),
 * and when it reached each step
 */
export type OfflineKitchen = {
     status: 'pending' | 'preparing' | 'ready' | 'served'
     preparingAt?: Date
     readyAt?: Date
     servedAt?: Date
}

/** The statuses a new order is saved through, each with its time */
function stepsOf(
     now: Date,
     servedAtOnce: boolean,
     kitchen: OfflineKitchen | undefined,
): { status: OrderStatus; at: Date }[] {
     const steps: { status: OrderStatus; at: Date }[] = [{ status: 'pending', at: now }]
     if (!kitchen) {
          if (servedAtOnce) steps.push({ status: 'served', at: now })
          return steps
     }
     const reached = (['preparing', 'ready', 'served'] as const).indexOf(
          kitchen.status as 'preparing',
     )
     const preparing = kitchen.preparingAt ?? now
     const ready = kitchen.readyAt ?? preparing
     // Accept = start cooking: Confirmed is recorded on the way (lifecycle's tapSteps)
     if (reached >= 0)
          steps.push({ status: 'confirmed', at: preparing }, { status: 'preparing', at: preparing })
     if (reached >= 1) steps.push({ status: 'ready', at: ready })
     if (reached >= 2) steps.push({ status: 'served', at: kitchen.servedAt ?? ready })
     return steps
}

/**
 * Saves a new Pending order — the guest's "Send order" and the staff's POS order alike, so both
 * reach the kitchen, the bill and Sales Reports the same way. `servedAtOnce` (a staff order at a
 * branch without the Kitchen Display): saved as Served — placed and handed over in one step. The caller has checked who may order
 * and priced the lines from the database.
 * - At a table: joins the table's current visit, or starts one; a visit left abandoned for hours
 *   (staff forgot "Close table") is closed first, so new guests never see the previous guests'
 *   orders.
 * - No table (`table: null`): its own visit and bill, paid first — Takeaway (no service charge,
 *   guide p.18 "Dine-in only") or Dining (eats here, no table chosen: with the service charge).
 */
export async function createOrder(
     payload: Payload,
     where: { organization: Organization; outlet: Outlet; table: Table | null },
     order: {
          lines: PricedLine[]
          note: string
          source: OrderSource
          /** "Guest · Table 07", or the staff member's name */
          by: string
          /** The staff member signed in with their PIN (Module 12), else none */
          staff?: number | null
          /** No kitchen step: Served at once (counter service) */
          servedAtOnce?: boolean
          /** A guest's QR order at a pay-first branch: held from the kitchen until paid */
          payFirst?: boolean
          /** With no table: Takeaway (default) or Dining — eats here without a table chosen */
          type?: OrderType
          /** No table: the guest's name or number ("Dara", "No. 12") */
          guestTag?: string
          /** The service charge and VAT to charge, instead of the branch's (an offline sale:
           * what the POS charged) */
          taxes?: TaxSettings
          /** A sale made with no internet (POS offline): when it was made, its device id, and
           * how far its kitchen got (none: as `servedAtOnce` says) */
          offline?: { id: string; at: Date; note: string; kitchen?: OfflineKitchen }
     },
): Promise<{ id: number; number: string; sessionId: number }> {
     const { organization, outlet, table } = where
     const type: OrderType = table ? 'dine_in' : (order.type ?? 'takeaway')
     const totals = orderTotals(
          order.lines,
          order.taxes ?? taxesFor(taxSettingsOf(outlet.taxes), type),
     )
     // An offline sale keeps its own time: its day, shift and order number are when it was made
     const now = order.offline?.at ?? new Date()
     const ref = table
          ? { organizationId: organization.id, outletId: outlet.id, tableId: table.id }
          : null
     let session: TableSession
     if (ref && table) {
          const { current, stale } = await findCurrentVisit(payload, ref)
          for (const old of stale) await closeStaleVisit(payload, old)
          session = current ?? (await openVisit(payload, ref, table.label, now))
     } else {
          session = await openTakeaway(
               payload,
               { organizationId: organization.id, outletId: outlet.id },
               now,
               type,
          )
     }

     const steps = stepsOf(now, order.servedAtOnce === true, order.offline?.kitchen)
     const day = orderDay(now)
     let created: { id: number; number: string } | null = null
     for (let attempt = 1; !created; attempt++) {
          const today = await payload.find({
               collection: 'orders',
               where: {
                    tenant: { equals: organization.id },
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
               const saved = await payload.create({
                    collection: 'orders',
                    data: {
                         tenant: organization.id,
                         outlet: outlet.id,
                         table: table?.id ?? null,
                         type,
                         guestTag: order.guestTag || null,
                         session: session.id,
                         number,
                         offlineId: order.offline?.id ?? null,
                         status: steps[steps.length - 1]!.status,
                         source: order.source,
                         payFirst: order.payFirst === true,
                         note: order.note,
                         items: order.lines,
                         ...totals,
                         placedAt: now.toISOString(),
                         // Each step's time (confirmedAt, preparingAt …)
                         ...Object.fromEntries(
                              steps.map((s) => [STATUS_TIME_FIELD[s.status], s.at.toISOString()]),
                         ),
                         activity: steps.map(({ status, at }) => ({
                              at: at.toISOString(),
                              status,
                              by: order.by,
                              staff: order.staff ?? null,
                              note: order.offline?.note ?? null,
                         })),
                    },
                    // Written by tok-scan's server: the caller checked the QR key or the staff
                    // member's permission
                    overrideAccess: true,
                    context: SERVER_WRITE,
               })
               created = { id: saved.id, number }
          } catch (error) {
               // Only a failed save is tried again (another order took the number meanwhile)
               if (attempt >= NUMBER_ATTEMPTS) {
                    // A takeaway's visit exists only for this order: don't leave it open, empty
                    if (!table) await closeEmptyTakeaway(payload, session)
                    throw error
               }
          }
     }
     // Saved: anything after this must never save it a second time
     if (ref && table) {
          try {
               await keepOnLiveVisit(payload, ref, table.label, created.id, session.id)
          } catch (error) {
               payload.logger.error({
                    err: error,
                    msg: 'Ordering: moving a new order to the live visit failed',
               })
          }
     }
     return { ...created, sessionId: session.id }
}
