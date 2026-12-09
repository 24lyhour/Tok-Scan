import 'server-only'

import type { OrgContext } from '@/modules/tenancy'
import type { Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'

import type { InvoiceStatus } from '../collections/invoices/constants'
import type { PaymentMethod } from '../collections/payments/constants'
import { type BillLine, billLines } from '../logic/bill'
import { toBillOrder } from '../server/bill'

/** One paid invoice as the printed receipt shows it (decided 2026-12-04) */
export type ReceiptData = {
     number: string
     status: InvoiceStatus
     paidAt: string
     /** The table's label; '' with no table */
     tableLabel: string
     /** No table, but the guest ate here (New sale Dining): "Dining", not "Takeaway" */
     eatIn: boolean
     /** No table: the guest's name or number ("Dara", "No. 12"); '' when none */
     guestTag: string
     /** Who took the payment */
     by: string
     /** Its orders' short numbers ("0147") */
     orders: string[]
     lines: BillLine[]
     subtotal: number
     discount: number
     discountPercent: number
     discountApprovedBy: string
     serviceCharge: number
     vat: number
     total: number
     exchangeRate: number
     totalKhr: number
     refunded: number
     /** Its payments: one, or each part of a split payment, in order */
     payments: {
          method: PaymentMethod
          amount: number
          reference: string
          received: number | null
          receivedKhr: number
          change: number
          changeKhr: number
     }[]
}

type Ctx = Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>

/**
 * A paid (or refunded) invoice of this branch by its number, with its dishes, totals and payment —
 * for the 80 mm receipt. Read as the signed-in person (access rules apply); null when it isn't
 * this branch's.
 */
export async function loadReceipt(
     ctx: Ctx,
     number: string,
     locale: Locale,
): Promise<ReceiptData | null> {
     const { payload, user, organization, outlet } = ctx
     const readAs = { user, overrideAccess: false } as const
     const scope = { tenant: { equals: organization.id }, outlet: { equals: outlet.id } }
     const { docs } = await payload.find({
          collection: 'invoices',
          where: { ...scope, number: { equals: number }, status: { in: ['paid', 'refunded'] } },
          limit: 1,
          pagination: false,
          depth: 0,
          ...readAs,
     })
     const invoice = docs[0]
     if (!invoice) return null
     const orderIds = (invoice.orders ?? []).flatMap((o) => {
          const id = relationId(o)
          return id ? [id] : []
     })
     const tableId = relationId(invoice.table)
     const sessionId = relationId(invoice.session)
     const [orders, payments, table, session] = await Promise.all([
          orderIds.length
               ? payload.find({
                      collection: 'orders',
                      where: { ...scope, id: { in: orderIds } },
                      sort: 'placedAt',
                      pagination: false,
                      depth: 0,
                      ...readAs,
                 })
               : null,
          payload.find({
               collection: 'payments',
               where: { ...scope, invoice: { equals: invoice.id } },
               // In the order they were taken (a split payment's parts, then the last one)
               sort: 'id',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          tableId
               ? payload
                      .findByID({ collection: 'tables', id: tableId, depth: 0, ...readAs })
                      .catch(() => null)
               : null,
          !tableId && sessionId
               ? payload
                      .findByID({
                           collection: 'table-sessions',
                           id: sessionId,
                           select: { type: true },
                           depth: 0,
                           ...readAs,
                      })
                      .catch(() => null)
               : null,
     ])
     const billOrders = (orders?.docs ?? []).map((o) => toBillOrder(o, locale))
     return {
          number: invoice.number,
          status: invoice.status,
          paidAt: invoice.paidAt ?? invoice.issuedAt,
          tableLabel: table?.label ?? '',
          eatIn: !tableId && session?.type === 'dine_in',
          guestTag: (orders?.docs ?? []).find((o) => o.guestTag)?.guestTag ?? '',
          by: invoice.by,
          orders: billOrders.map((o) => o.number.slice(-4)),
          lines: billLines(billOrders),
          subtotal: invoice.subtotal,
          discount: invoice.discount,
          discountPercent: invoice.discountPercent ?? 0,
          discountApprovedBy: invoice.discountApprovedBy ?? '',
          serviceCharge: invoice.serviceCharge,
          vat: invoice.vat,
          total: invoice.total,
          exchangeRate: invoice.exchangeRate,
          totalKhr: invoice.totalKhr,
          refunded: invoice.refunded ?? 0,
          payments: payments.docs.map((payment) => ({
               method: payment.method,
               amount: payment.amount,
               reference: payment.reference ?? '',
               received: payment.received ?? null,
               receivedKhr: payment.receivedKhr ?? 0,
               change: payment.change ?? 0,
               changeKhr: payment.changeKhr ?? 0,
          })),
     }
}
