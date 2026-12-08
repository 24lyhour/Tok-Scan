import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { businessDayStart, shiftsFor } from '@/modules/tenancy/rules'
import type { Order, TableSession } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { SERVER_WRITE } from '../collections/server-write'
import { sessionNumber } from '../logic/numbers'
import { STATUS_TIME_FIELD } from '../logic/lifecycle'
import {
     canCloseVisit,
     isEarlierVisit,
     isSettled,
     isStaleVisit,
     lastActivity,
} from '../logic/visits'

/**
 * A table's visit (table-session) is the guests' running bill: every order of one sitting. It ends
 * when staff press "Close table", or by itself once plainly abandoned (logic/visits → isStaleVisit)
 * — so the next guests at the table never see the previous guests' orders. The one place that
 * decides which visit is "current": the guest menu, the guest's orders page and "Send order".
 *
 * Public reads/writes here (guests have no account) name the tenant AND the branch explicitly
 * (Module 14 §5.2 rule 4) and write server-only fields with SERVER_WRITE — the same exception as
 * placing an order: the QR code's secret key was checked by the caller.
 */

/** An order's activity log as it is, to append a step (keeps who did each one, and their id) */
export const keepActivity = (activity: Order['activity']) =>
     (activity ?? []).map(({ at, status, by, staff, note }) => ({
          at,
          status,
          by,
          staff: relationId(staff) ?? null,
          note: note ?? null,
     }))

/** Which table: its restaurant, branch and id */
export type TableRef = { organizationId: number; outletId: number; tableId: number }

/** Who closes: a staff member (their access rules apply) or the server itself (abandoned visits) */
type Closer =
     | {
            by: string
            /** The staff member signed in with their PIN (Module 12), else none */
            staff?: number | null
            user: OrgContext['user']
            overrideAccess: false
       }
     | { by: string; staff?: undefined; overrideAccess: true }

const scope = ({ organizationId, outletId }: TableRef) => ({
     tenant: { equals: organizationId },
     outlet: { equals: outletId },
})

/** When today's business day began at this branch (its first shift, Phnom Penh time) */
export async function businessDayStartOf(
     payload: Payload,
     { organizationId, outletId }: Pick<TableRef, 'organizationId' | 'outletId'>,
     now = Date.now(),
): Promise<number> {
     const [organization, outlet] = await Promise.all([
          payload.findByID({
               collection: 'organizations',
               id: organizationId,
               depth: 0,
               overrideAccess: true,
          }),
          payload.findByID({ collection: 'outlets', id: outletId, depth: 0, overrideAccess: true }),
     ])
     return businessDayStart(now, shiftsFor(organization, outlet))
}

/**
 * The table's current visit, or null when there is none. Newest first: should two visits be open
 * at once (two phones' first orders at the same moment), the newest is the current one. A visit is
 * never current when it is over (decided 2026-12-04):
 * - abandoned (`isStaleVisit`), or left from an earlier business day (`isEarlierVisit`) — new
 *   guests start their own visit and never see the old orders;
 * - one with nothing left to pay is returned in `stale`, for "Send order" to close; one with a
 *   bill still to pay stays open for the POS (Earlier days / its own chip) — closing it would mark
 *   unpaid dishes Completed.
 */
export async function findCurrentVisit(
     payload: Payload,
     ref: TableRef,
     now = Date.now(),
): Promise<{ current: TableSession | null; stale: TableSession[] }> {
     const { docs: open } = await payload.find({
          collection: 'table-sessions',
          where: {
               ...scope(ref),
               table: { equals: ref.tableId },
               status: { not_equals: 'closed' },
          },
          sort: '-startedAt',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     let current: TableSession | null = null
     const stale: TableSession[] = []
     if (!open.length) return { current, stale }
     const dayStart = await businessDayStartOf(payload, ref, now)
     for (const session of open) {
          const { docs: orders } = await payload.find({
               collection: 'orders',
               where: { ...scope(ref), session: { equals: session.id } },
               select: { status: true, updatedAt: true, placedAt: true },
               pagination: false,
               depth: 0,
               overrideAccess: true,
          })
          const statuses = orders.map((o) => o.status)
          const over =
               isStaleVisit(
                    {
                         status: session.status,
                         statuses,
                         lastActivityAt: lastActivity(
                              session.startedAt,
                              orders.map((o) => o.updatedAt),
                         ),
                    },
                    now,
               ) ||
               isEarlierVisit(
                    session.startedAt,
                    orders.map((o) => o.placedAt),
                    dayStart,
               )
          if (!over) current ??= session
          else if (isSettled(statuses)) stale.push(session)
     }
     return { current, stale }
}

/** Starts a new visit at the table (the first order of new guests) */
export function openVisit(payload: Payload, ref: TableRef, tableLabel: string, now = new Date()) {
     return payload.create({
          collection: 'table-sessions',
          data: {
               tenant: ref.organizationId,
               outlet: ref.outletId,
               table: ref.tableId,
               number: sessionNumber(tableLabel, now),
               status: 'open',
               startedAt: now.toISOString(),
          },
          depth: 0,
          overrideAccess: true,
          context: SERVER_WRITE,
     })
}

/**
 * Starts a visit with no table: one order, its own bill (paid first on the POS). Takeaway ("TA-…")
 * or Dining — eats here, no table chosen ("DI-…", the New sale Dining tab).
 */
export function openTakeaway(
     payload: Payload,
     where: { organizationId: number; outletId: number },
     now = new Date(),
     type: 'dine_in' | 'takeaway' = 'takeaway',
) {
     return payload.create({
          collection: 'table-sessions',
          data: {
               tenant: where.organizationId,
               outlet: where.outletId,
               table: null,
               type,
               number: sessionNumber(type === 'takeaway' ? 'TA' : 'DI', now),
               status: 'open',
               startedAt: now.toISOString(),
          },
          depth: 0,
          overrideAccess: true,
          context: SERVER_WRITE,
     })
}

/**
 * Ends a visit; 'busy' (and the visit stays open) when an order is still waiting, cooking or ready.
 * Race-safe with a guest's "Send order": the visit is closed FIRST, then its orders are checked
 * again — an order that slipped in meanwhile reopens it (and "Send order" moves an order that
 * landed on a closed visit to a live one, see placeOrder). Only then do its served orders become
 * Completed, with the time and who in their activity log.
 */
export async function closeVisit(
     payload: Payload,
     session: TableSession,
     closer: Closer,
): Promise<'closed' | 'busy'> {
     const { by, staff = null, ...access } = closer
     const where = {
          tenant: { equals: relationId(session.tenant) ?? 0 },
          session: { equals: session.id },
     }
     const ordersNow = async () =>
          (
               await payload.find({
                    collection: 'orders',
                    where,
                    pagination: false,
                    depth: 0,
                    ...access,
               })
          ).docs
     const setStatus = (status: 'open' | 'closed', closedAt: string | null) =>
          payload.update({
               collection: 'table-sessions',
               id: session.id,
               data: { status, closedAt },
               depth: 0,
               ...access,
               context: SERVER_WRITE,
          })

     // A quick look first, so a busy table isn't even closed for a moment
     if (!canCloseVisit((await ordersNow()).map((o) => o.status))) return 'busy'
     const at = new Date().toISOString()
     await setStatus('closed', at)
     const orders = await ordersNow()
     if (!canCloseVisit(orders.map((o) => o.status))) {
          await setStatus('open', null)
          return 'busy'
     }
     for (const order of orders.filter((o) => o.status === 'served')) {
          await payload.update({
               collection: 'orders',
               id: order.id,
               data: {
                    status: 'completed',
                    [STATUS_TIME_FIELD.completed]: at,
                    activity: [
                         ...keepActivity(order.activity),
                         { at, status: 'completed', by, staff },
                    ],
               },
               depth: 0,
               ...access,
               context: SERVER_WRITE,
          })
     }
     return 'closed'
}

/**
 * A bill was just paid in full: the visit ends — unless the kitchen still has orders of it (paid
 * first, or one that slipped in). Then it stays open, and "Bill requested" with the guest's chosen
 * method is cleared: the next order is its own checkout (decided 2026-12-08).
 */
export async function endPaidVisit(
     payload: Payload,
     session: TableSession,
     closer: Closer,
): Promise<'closed' | 'open'> {
     if ((await closeVisit(payload, session, closer)) === 'closed') return 'closed'
     await payload.update({
          collection: 'table-sessions',
          id: session.id,
          data: { status: 'open', billMethod: null },
          depth: 0,
          overrideAccess: true,
          context: SERVER_WRITE,
     })
     return 'open'
}
