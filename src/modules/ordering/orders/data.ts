import 'server-only'

import type { Payload } from 'payload'

import type { Order, TableSession } from '@/payload-types'
import { businessDayStart, type Shift } from '@/modules/tenancy/rules'
import type { Locale } from '@/shared/i18n/locales'
import { isTranslatedText, pickText } from '@/shared/i18n/translated-text'
import { relationId } from '@/shared/lib/payload'

import type { OrderSource, OrderStatus } from '../collections/orders/constants'
import type { SessionStatus } from '../collections/table-sessions/constants'
import { isActive } from '../logic/lifecycle'
import { shortOrderNumber } from '../logic/numbers'

/** Paid before the kitchen gets it: a pay-first QR order, a takeaway, or any with no table */
export const paysFirst = (o: Pick<Order, 'payFirst' | 'type' | 'table'>) =>
     o.payFirst === true || o.type === 'takeaway' || relationId(o.table) == null

/** An order as the Orders page shows it — names already in the staff member's language */
export type StaffOrder = {
     id: number
     number: string
     short: string
     /** 0 for a takeaway */
     tableId: number
     /** No table: taken on the POS, its own bill */
     takeaway: boolean
     /** No table, but the guest eats here (the POS New sale Dining tab) */
     eatIn: boolean
     /** No table: the guest's name or number ("Dara", "No. 12"); '' when none */
     guestTag: string
     sessionId: number
     status: OrderStatus
     source: OrderSource
     note: string
     items: { name: string; options: string[]; quantity: number; note: string; lineTotal: number }[]
     itemCount: number
     subtotal: number
     serviceCharge: number
     vat: number
     total: number
     placedAt: string
     /** When its bill was paid */
     paidAt: string | null
     /**
      * Paid first — no table, or a guest's QR order at a pay-first branch: the kitchen gets it
      * only once paid (`paidAt`)
      */
     payFirst: boolean
     /** Made on the POS with no internet, sent once it was back */
     offline: boolean
     /** Minutes since it was placed (worked out on the server, so pages agree) */
     waitMinutes: number
     activity: { at: string; status: OrderStatus; by: string; note: string | null }[]
}

/** An open visit: whether the bill was asked for, and its running total */
export type StaffSession = { id: number; tableId: number; status: SessionStatus; total: number }

function toStaffOrder(o: Order, locale: Locale, now: number): StaffOrder {
     const items = (o.items ?? []).map((item) => ({
          name: isTranslatedText(item.name) ? pickText(item.name, locale) : '',
          options: Array.isArray(item.options)
               ? item.options.flatMap((opt) =>
                      typeof opt === 'object' &&
                      opt &&
                      'choice' in opt &&
                      isTranslatedText(opt.choice)
                           ? [pickText(opt.choice, locale)]
                           : [],
                 )
               : [],
          quantity: item.quantity,
          note: item.note ?? '',
          lineTotal: item.lineTotal,
     }))
     return {
          id: o.id,
          number: o.number,
          short: shortOrderNumber(o.number),
          tableId: relationId(o.table) ?? 0,
          takeaway: o.type === 'takeaway' || relationId(o.table) == null,
          eatIn: o.type === 'dine_in' && relationId(o.table) == null,
          guestTag: o.guestTag ?? '',
          sessionId: relationId(o.session) ?? 0,
          status: o.status,
          source: o.source,
          note: o.note ?? '',
          items,
          itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
          paidAt: o.paidAt ?? null,
          payFirst: paysFirst(o),
          offline: Boolean(o.offlineId),
          subtotal: o.subtotal,
          serviceCharge: o.serviceCharge,
          vat: o.vat,
          total: o.total,
          placedAt: o.placedAt,
          waitMinutes: Math.max(0, Math.floor((now - new Date(o.placedAt).getTime()) / 60_000)),
          activity: (o.activity ?? []).map((a) => ({
               at: a.at,
               status: a.status,
               by: a.by,
               note: a.note ?? null,
          })),
     }
}

/**
 * The branch's orders for the Orders page and the kitchen: today's business day only (from the
 * first shift's start), newest first — and today's open visits with their running
 * totals. Visits left open from an earlier day are only counted (`earlier`): the POS handles them
 * under "Earlier days", so the kitchen never cooks, and the list never shows, yesterday's orders.
 * Read as the signed-in staff member (access rules apply), never with overrideAccess.
 */
export async function loadOutletOrders(
     payload: Payload,
     user: { id: number; collection: 'users' } & object,
     outletId: number,
     locale: Locale,
     /** The branch's shifts: today's business day starts at the first one's start */
     shifts: readonly Shift[],
): Promise<{ orders: StaffOrder[]; sessions: StaffSession[]; earlier: number }> {
     const now = Date.now()
     const dayStart = businessDayStart(now, shifts)
     const since = new Date(dayStart).toISOString()
     const [orders, sessions] = await Promise.all([
          payload.find({
               collection: 'orders',
               where: {
                    outlet: { equals: outletId },
                    placedAt: { greater_than_equal: since },
               },
               sort: '-placedAt',
               limit: 300,
               depth: 0,
               user,
               overrideAccess: false,
          }),
          payload.find({
               collection: 'table-sessions',
               where: { outlet: { equals: outletId }, status: { not_equals: 'closed' } },
               // Newest first: the page takes a table's first one as its current visit
               sort: '-startedAt',
               pagination: false,
               depth: 0,
               user,
               overrideAccess: false,
          }),
     ])
     const staffOrders = orders.docs.map((o) => toStaffOrder(o, locale, now))
     // Each running bill from all of its visit's orders (a visit can span midnight)
     const billed = sessions.docs.length
          ? (
                 await payload.find({
                      collection: 'orders',
                      where: {
                           outlet: { equals: outletId },
                           session: { in: sessions.docs.map((s) => s.id) },
                           status: { not_equals: 'cancelled' },
                      },
                      select: { session: true, total: true, placedAt: true },
                      pagination: false,
                      depth: 0,
                      user,
                      overrideAccess: false,
                 })
            ).docs
          : []
     const totalOf = (session: TableSession) =>
          billed
               .filter((o) => relationId(o.session) === session.id)
               .reduce((sum, o) => sum + o.total, 0)
     // Left from an earlier day: started before today and no order since
     const before = (iso: string) => new Date(iso).getTime() < dayStart
     const isEarlier = (session: TableSession) =>
          before(session.startedAt) &&
          billed
               .filter((o) => relationId(o.session) === session.id)
               .every((o) => before(o.placedAt))
     const today = sessions.docs.filter((s) => !isEarlier(s))
     return {
          orders: staffOrders,
          earlier: sessions.docs.length - today.length,
          sessions: today.map((s) => ({
               id: s.id,
               tableId: relationId(s.table) ?? 0,
               status: s.status,
               total: Math.round(totalOf(s) * 100) / 100,
          })),
     }
}

export { isActive }
