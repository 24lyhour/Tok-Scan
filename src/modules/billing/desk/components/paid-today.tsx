import { Printer } from 'lucide-react'

import type { BillingContent } from '@/i18n/en/billing'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, formatTime, interpolate } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'

import { cashPair } from '../../drawer/components/drawer-ui'
import type { PaidInvoice } from '../data'
import { PaidTodayHeader, type PaidTotals } from './paid-totals'
import { RefundButton } from './refund-button'

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/** "Received $20.00 · change $8.45" / "Received KHR 47,400 · no change" */
export function cashLine(
     cash: { received: number; receivedKhr: number; change: number; changeKhr: number },
     copy: BillingContent['desk'],
) {
     const received = cashPair(cash.received, cash.receivedKhr)
     return cash.change > 0 || cash.changeKhr > 0
          ? interpolate(copy.cashLine, { received, change: cashPair(cash.change, cash.changeKhr) })
          : interpolate(copy.cashExact, { received })
}

/**
 * Today's paid invoices (guide p.11–12): number, table, total, method (cash: what was handed over
 * and the change given back), time — its Receipt (80 mm, to print again) and Refund 🛡; Auto total
 * (a switch) adds today's totals on top
 */
export function PaidToday({
     paid,
     locale,
     staffMode,
     copy,
     methods,
     takeaway,
     dining,
     receiptLabel,
}: {
     paid: PaidInvoice[]
     locale: Locale
     staffMode: boolean
     copy: BillingContent['desk']
     methods: BillingContent['methods']
     /** The Table cell with no table: Takeaway, or Dining (the guest ate here) */
     takeaway: string
     dining: string
     /** Each row's Receipt link */
     receiptLabel: string
}) {
     const cols = copy.columns
     // Auto total: today's invoices, what came in and went back, by method
     const cents = (v: number) => Math.round(v * 100) / 100
     const totals: PaidTotals = {
          invoices: paid.length,
          collected: cents(paid.reduce((s, inv) => s + inv.total, 0)),
          refunded: cents(paid.reduce((s, inv) => s + inv.refunded, 0)),
          // Each payment counts under its own method (a split payment under each of its parts)
          byMethod: [...new Set(paid.flatMap((inv) => inv.methods))].map((method) => ({
               method,
               total: cents(
                    paid
                         .flatMap((inv) => inv.payments)
                         .filter((p) => p.method === method)
                         .reduce((s, p) => s + p.amount, 0),
               ),
          })),
     }
     return (
          <section aria-labelledby="paid-today" className="rounded-3xl border border-line bg-white">
               <PaidTodayHeader title={copy.paidToday} totals={totals} />
               {paid.length ? (
                    <div className="overflow-x-auto">
                         <table aria-labelledby="paid-today" className="w-full text-sm">
                              <thead>
                                   <tr className="border-b border-line bg-paper/60 text-left text-xs text-ink-3">
                                        <th className="px-4 py-2 font-medium">{cols.invoice}</th>
                                        <th className="px-4 py-2 font-medium">{cols.table}</th>
                                        <th className="px-4 py-2 text-right font-medium">
                                             {cols.total}
                                        </th>
                                        <th className="px-4 py-2 font-medium">{cols.method}</th>
                                        <th className="px-4 py-2 font-medium">{cols.time}</th>
                                        <th className="px-4 py-2">
                                             <span className="sr-only">{cols.actions}</span>
                                        </th>
                                   </tr>
                              </thead>
                              <tbody>
                                   {paid.map((inv) => (
                                        <tr
                                             key={inv.number}
                                             className="border-b border-line last:border-0"
                                        >
                                             <td className="tabular px-4 py-2 font-medium text-ink">
                                                  {inv.number}
                                             </td>
                                             <td className="px-4 py-2">
                                                  {inv.label || (inv.eatIn ? dining : takeaway)}
                                             </td>
                                             <td className="tabular px-4 py-2 text-right">
                                                  {money(inv.total)}
                                                  {inv.refunded > 0 && (
                                                       <span className="block text-xs text-error">
                                                            {inv.status === 'refunded'
                                                                 ? copy.refundedAll
                                                                 : interpolate(copy.refundedPart, {
                                                                        amount: money(inv.refunded),
                                                                   })}
                                                       </span>
                                                  )}
                                             </td>
                                             <td className="px-4 py-2">
                                                  {inv.methods.length > 1
                                                       ? `${copy.split.label} · ${inv.methods.map((x) => methods[x]).join(' + ')}`
                                                       : inv.methods[0]
                                                         ? methods[inv.methods[0]]
                                                         : ''}
                                                  {inv.cash && (
                                                       <span className="tabular block text-xs text-ink-2">
                                                            {cashLine(inv.cash, copy)}
                                                       </span>
                                                  )}
                                             </td>
                                             <td className="tabular px-4 py-2">
                                                  {formatTime(
                                                       clockAtRestaurant(new Date(inv.paidAt)).time,
                                                       locale,
                                                  )}
                                             </td>
                                             <td className="space-x-1 px-4 py-2 text-right whitespace-nowrap">
                                                  <a
                                                       href={APP_ROUTES.receipt(inv.number)}
                                                       target="_blank"
                                                       rel="noopener"
                                                       className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-paper"
                                                  >
                                                       <Printer aria-hidden className="size-4" />
                                                       {receiptLabel}
                                                  </a>
                                                  {inv.payments
                                                       .filter((p) => p.refundable > 0)
                                                       .map((p) => (
                                                            <RefundButton
                                                                 key={p.id}
                                                                 paymentId={p.id}
                                                                 invoice={inv.number}
                                                                 subtitle={`${p.number} · ${methods[p.method]} · ${money(p.amount)}`}
                                                                 max={p.refundable}
                                                                 staffMode={staffMode}
                                                                 method={
                                                                      inv.payments.length > 1
                                                                           ? methods[p.method]
                                                                           : undefined
                                                                 }
                                                            />
                                                       ))}
                                             </td>
                                        </tr>
                                   ))}
                              </tbody>
                         </table>
                    </div>
               ) : (
                    <p className="px-4 py-6 text-sm text-ink-2">{copy.nonePaid}</p>
               )}
          </section>
     )
}
