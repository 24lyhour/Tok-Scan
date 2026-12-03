import 'server-only'

import type { Payload } from 'payload'

import type { Invoice, Order, TableSession, User } from '@/payload-types'
import type { Locale } from '@/shared/i18n/locales'
import { isTranslatedText, pickText } from '@/shared/i18n/translated-text'
import { relationId } from '@/shared/lib/payload'

import {
     type BillLine,
     type BillOrder,
     billLines,
     type BillTotals,
     billTotals,
     payState,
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
     /** Its paid invoices, newest first */
     invoices: Invoice[]
}

/** An order as the bill needs it, dish names in the reader's language */
export function toBillOrder(o: Order, locale: Locale): BillOrder {
     return {
          id: o.id,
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
     const where = {
          tenant: { equals: scope.organizationId },
          outlet: { equals: scope.outletId },
          session: { equals: session.id },
     }
     const [orders, invoices] = await Promise.all([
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
               where: { ...where, status: { equals: 'paid' } },
               sort: '-paidAt',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
     ])
     const paidOrders = new Set(
          invoices.docs.flatMap((inv) => (inv.orders ?? []).map((o) => relationId(o))),
     )
     const unpaid = orders.docs
          .filter(
               (o) => o.status !== 'cancelled' && o.status !== 'completed' && !paidOrders.has(o.id),
          )
          .map((o) => toBillOrder(o, locale))
     const billable = unpaid.filter((o) => o.status === 'served')
     return {
          session,
          orders: orders.docs,
          billable,
          lines: billLines(unpaid),
          totals: billTotals(unpaid),
          state: payState(
               orders.docs.map((o) => o.status),
               billable.length,
          ),
          invoices: invoices.docs,
     }
}
