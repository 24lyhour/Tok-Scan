import type { BillingContent } from '@/i18n/en/billing'
import { formatMoney, formatTime, interpolate } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'

import type { PaidInvoice } from '../data'
import { RefundButton } from './refund-button'

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/** Today's paid invoices (guide p.11–12): number, table, total, method, time — and Refund 🛡 */
export function PaidToday({
     paid,
     locale,
     staffMode,
     copy,
     methods,
     takeaway,
}: {
     paid: PaidInvoice[]
     locale: Locale
     staffMode: boolean
     copy: BillingContent['desk']
     methods: BillingContent['methods']
     /** The Table cell of a takeaway (no table) */
     takeaway: string
}) {
     const cols = copy.columns
     return (
          <section aria-labelledby="paid-today" className="rounded-3xl border border-line bg-white">
               <h2
                    id="paid-today"
                    className="border-b border-line px-4 py-3 font-semibold text-ink"
               >
                    {copy.paidToday}
               </h2>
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
                                             <td className="px-4 py-2">{inv.label || takeaway}</td>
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
                                                  {inv.method ? methods[inv.method] : ''}
                                             </td>
                                             <td className="tabular px-4 py-2">
                                                  {formatTime(
                                                       clockAtRestaurant(new Date(inv.paidAt)).time,
                                                       locale,
                                                  )}
                                             </td>
                                             <td className="px-4 py-2 text-right">
                                                  {inv.paymentId && inv.refundable > 0 && (
                                                       <RefundButton
                                                            paymentId={inv.paymentId}
                                                            invoice={inv.number}
                                                            subtitle={[
                                                                 inv.paymentNumber,
                                                                 inv.method
                                                                      ? methods[inv.method]
                                                                      : '',
                                                            ]
                                                                 .filter(Boolean)
                                                                 .join(' · ')}
                                                            max={inv.refundable}
                                                            staffMode={staffMode}
                                                       />
                                                  )}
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
