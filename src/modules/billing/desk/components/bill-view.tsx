import { BellRing, ShieldCheck } from 'lucide-react'

import type { BillingContent } from '@/i18n/en/billing'
import { Note } from '@/shared/components/ui/note'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'

import type { DeskBill } from '../data'
import { DiscountButton } from './discount-button'
import { PaymentPanel } from './payment-panel'
import { VoidButton } from './void-button'

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/**
 * Middle + right panes (guide p.14): the chosen table's bill — its orders (each can be voided 🛡),
 * the dishes, Subtotal → Discount (who authorised it) → Service → VAT → Total ≈ Riel — and Take
 * payment once every order is served.
 */
export function BillView({
     bill,
     rate,
     drawerOpen,
     staffMode,
     copy,
     statusName,
}: {
     bill: DeskBill
     rate: number
     drawerOpen: boolean
     staffMode: boolean
     copy: BillingContent['desk']
     /** An order status in words (Orders page wording) */
     statusName: (status: DeskBill['orders'][number]['status']) => string
}) {
     const title = interpolate(copy.bill, { table: interpolate(copy.table, { label: bill.label }) })
     const { totals, discount } = bill
     return (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
               <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                         <h2 id="pay-bill" className="text-lg font-bold text-ink">
                              {title}
                         </h2>
                         {bill.requested && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-saffron-100 px-2.5 py-0.5 text-xs font-semibold text-ink">
                                   <BellRing aria-hidden className="size-3.5" />
                                   {copy.requested}
                              </span>
                         )}
                         <span className="ml-auto">
                              <DiscountButton
                                   sessionId={bill.sessionId}
                                   current={discount}
                                   staffMode={staffMode}
                              />
                         </span>
                    </div>

                    {bill.orders.length > 0 && (
                         <ul
                              aria-label={copy.ordersTitle}
                              className="divide-y divide-line rounded-2xl border border-line text-sm"
                         >
                              {bill.orders.map((o) => (
                                   <li key={o.id} className="flex items-center gap-3 px-3 py-1.5">
                                        <span className="tabular font-semibold text-ink">
                                             #{o.number.slice(-4)}
                                        </span>
                                        <span className="text-xs text-ink-2">
                                             {statusName(o.status)}
                                        </span>
                                        <span className="tabular ml-auto text-ink-2">
                                             {money(o.total)}
                                        </span>
                                        <VoidButton
                                             orderId={o.id}
                                             number={`#${o.number.slice(-4)}`}
                                             staffMode={staffMode}
                                        />
                                   </li>
                              ))}
                         </ul>
                    )}

                    {bill.lines.length > 0 && (
                         <table aria-label={title} className="w-full text-sm">
                              <thead>
                                   <tr className="border-b border-line text-left text-xs text-ink-3">
                                        <th className="py-2 font-medium">{copy.item}</th>
                                        <th className="py-2 text-right font-medium">{copy.qty}</th>
                                        <th className="py-2 text-right font-medium">
                                             {copy.amount}
                                        </th>
                                   </tr>
                              </thead>
                              <tbody>
                                   {bill.lines.map((line, i) => (
                                        <tr key={i} className="border-b border-line last:border-0">
                                             <td className="py-2 text-ink">
                                                  {line.name}
                                                  {line.options.length > 0 && (
                                                       <span className="block text-xs text-ink-2">
                                                            {line.options.join(' · ')}
                                                       </span>
                                                  )}
                                             </td>
                                             <td className="tabular py-2 text-right">
                                                  {line.quantity}
                                             </td>
                                             <td className="tabular py-2 text-right">
                                                  {money(line.amount)}
                                             </td>
                                        </tr>
                                   ))}
                              </tbody>
                         </table>
                    )}

                    <dl className="tabular space-y-1.5 border-t border-line pt-3 text-sm">
                         <div className="flex justify-between text-ink-2">
                              <dt>{copy.subtotal}</dt>
                              <dd>{money(totals.subtotal)}</dd>
                         </div>
                         {discount && (
                              <div className="flex justify-between gap-3 text-brand-700">
                                   <dt className="flex flex-wrap items-center gap-x-2">
                                        {interpolate(copy.discountLine, {
                                             reason: discount.reason,
                                             percent: String(discount.percent),
                                        })}
                                        <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold">
                                             <ShieldCheck aria-hidden className="size-3" />
                                             {interpolate(copy.authorised, {
                                                  name: discount.approvedBy,
                                             })}
                                        </span>
                                   </dt>
                                   <dd>−{money(totals.discount)}</dd>
                              </div>
                         )}
                         <div className="flex justify-between text-ink-2">
                              <dt>{copy.serviceCharge}</dt>
                              <dd>{money(totals.serviceCharge)}</dd>
                         </div>
                         <div className="flex justify-between text-ink-2">
                              <dt>{copy.vat}</dt>
                              <dd>{money(totals.vat)}</dd>
                         </div>
                         <div className="flex items-baseline justify-between pt-1 text-lg font-bold text-ink">
                              <dt>{copy.total}</dt>
                              <dd className="text-right">
                                   {money(totals.total)}
                                   {rate > 0 && (
                                        <span className="block text-xs font-medium text-ink-2">
                                             {interpolate(copy.riel, {
                                                  amount: formatMoney(
                                                       usdToKhr(totals.total, rate),
                                                       'KHR',
                                                  ),
                                             })}
                                        </span>
                                   )}
                              </dd>
                         </div>
                    </dl>
               </div>
               {bill.state === 'ok' ? (
                    <PaymentPanel
                         key={`${bill.sessionId}-${totals.total}`}
                         sessionId={bill.sessionId}
                         total={totals.total}
                         rate={rate}
                         drawerOpen={drawerOpen}
                    />
               ) : (
                    <Note>{bill.state === 'inProgress' ? copy.notReady : copy.nothing}</Note>
               )}
          </div>
     )
}
