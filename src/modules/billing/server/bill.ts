import 'server-only'

import type { Payload } from 'payload'

import type { Discount, Invoice, Order, TableSession, User } from '@/payload-types'
import type { Locale } from '@/shared/i18n/locales'
import { isTranslatedText, pickText } from '@/shared/i18n/translated-text'
import { relationId } from '@/shared/lib/payload'

import {
     type BillLine,
     type BillOrder,
     billLines,
     type BillTotals,
     billTotals,
     isBillable,
     payState,
     visitPaysFirst,
     withDiscount,
} from '../logic/bill'

/** Read as a staff member (their access rules apply), or as tok-scan's server (guest pages) */
export type ReadAs = { user: User; overrideAccess: false } | { overrideAccess: true }

/** A visit's bill: what's left to pay, what was paid */
export type VisitBill = {
     session: TableSession
     /** Every order of the visit (any status) */
     orders: Order[]
     /** Served orders not paid yet — what "Confirm cash" bills */
     billable: BillOrder[]
     /** The running bill shown to guest and staff: every order not cancelled nor paid yet (once
      *  it can be paid — nothing in progress — these are exactly the billable orders) */
     lines: BillLine[]
     totals: BillTotals
     /** Can it be paid now? */
     state: ReturnType<typeof payState>
     /** Its paid (or refunded) invoices, newest first */
     invoices: Invoice[]
     /** The visit's discount, if any (0 % = none) */
     discount: Pick<Discount, 'percent' | 'reason' | 'approvedBy'> | null
     /** The served orders' totals, with the discount: what paying now charges */
     payTotals: BillTotals
     /**
      * Its orders are paid first, before they are served: no table (counter), or a guest's QR order
      * at a pay-first branch
      */
     payFirst: boolean
     /** Paid already, the kitchen still on it (no table): closes by itself once served */
     prepaid: boolean
     /** Orders on a paid invoice */
     paidOrders: Set<number>
}

/** An order as the bill needs it, dish names in the reader's language */
export function toBillOrder(o: Order, locale: Locale): BillOrder {
     return {
          id: o.id,
          number: o.number,
          status: o.status,
          items: (o.items ?? []).map((item) => ({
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
               lineTotal: item.lineTotal,
          })),
          subtotal: o.subtotal,
          serviceCharge: o.serviceCharge,
          vat: o.vat,
          total: o.total,
     }
}

/** A visit's bill from its orders, invoices and discount (loaded by the callers below) */
function visitBillOf(
     session: TableSession,
     orders: Order[],
     invoices: Invoice[],
     found: Discount | undefined,
     locale: Locale,
): VisitBill {
     const discount =
          found && found.percent > 0
               ? { percent: found.percent, reason: found.reason, approvedBy: found.approvedBy }
               : null
     const percent = discount?.percent ?? 0
     const paidOrders = new Set(
          invoices.flatMap((inv) => (inv.orders ?? []).map((o) => relationId(o))),
     )
     const unpaid = orders
          .filter(
               (o) => o.status !== 'cancelled' && o.status !== 'completed' && !paidOrders.has(o.id),
          )
          .map((o) => toBillOrder(o, locale))
     // Pay first: no table (counter, decided 2026-12-03), or a guest's QR order at a pay-first
     // branch still to pay (decided 2026-12-08) — else only what was served
     const payFirst = visitPaysFirst(
          session.type === 'takeaway' || relationId(session.table) == null,
          orders,
          paidOrders,
     )
     const billable = unpaid.filter((o) => isBillable(o.status, payFirst))
     const state = payState(
          orders.map((o) => o.status),
          billable.length,
          payFirst,
     )
     return {
          session,
          orders,
          billable,
          lines: billLines(unpaid),
          totals: withDiscount(billTotals(unpaid), percent),
          state,
          invoices,
          discount,
          payTotals: withDiscount(billTotals(billable), percent),
          payFirst,
          prepaid:
               payFirst && invoices.length > 0 && billable.length === 0 && state === 'inProgress',
          paidOrders: new Set([...paidOrders].filter((id): id is number => typeof id === 'number')),
     }
}

/**
 * The bill of one visit of this branch: its orders, the running bill (lines + totals), the served
 * ones not paid yet, whether it can be paid now, and its paid invoices. Names the tenant and branch
 * (Module 14 §5).
 */
export async function loadVisitBill(
     payload: Payload,
     scope: { organizationId: number; outletId: number },
     session: TableSession,
     locale: Locale,
     readAs: ReadAs,
): Promise<VisitBill> {
     const [bill] = await loadVisitBills(payload, scope, [session], locale, readAs)
     return bill
}

/** The bills of several visits of this branch at once (three reads in all), in the same order */
export async function loadVisitBills(
     payload: Payload,
     scope: { organizationId: number; outletId: number },
     sessions: readonly TableSession[],
     locale: Locale,
     readAs: ReadAs,
): Promise<VisitBill[]> {
     if (!sessions.length) return []
     const where = {
          tenant: { equals: scope.organizationId },
          outlet: { equals: scope.outletId },
          session: { in: sessions.map((s) => s.id) },
     }
     const [orders, invoices, discounts] = await Promise.all([
          payload.find({
               collection: 'orders',
               where,
               sort: 'placedAt',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          payload.find({
               collection: 'invoices',
               where: { ...where, status: { in: ['paid', 'refunded'] } },
               sort: '-paidAt',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          payload.find({
               collection: 'discounts',
               where,
               pagination: false,
               depth: 0,
               ...readAs,
          }),
     ])
     return sessions.map((session) => {
          const of = <T extends { session?: number | TableSession | null }>(docs: T[]) =>
               docs.filter((d) => relationId(d.session) === session.id)
          return visitBillOf(
               session,
               of(orders.docs),
               of(invoices.docs),
               of(discounts.docs)[0],
               locale,
          )
     })
}
