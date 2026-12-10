'use client'

import { Check } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import type { FeedPayment } from '@/shared/lib/customer-feed'

import { cashPair } from '../../drawer/components/drawer-ui'

const money = (n: number) => formatMoney(n, 'USD', { cents: true })

/**
 * The customer display's green panel while the cashier takes payment (decided 2026-12-10): the
 * method, the split parts paid already, what this payment pays — and for cash, what the customer
 * handed over and the change, following the cashier's typing. Same panel, same colour as the total.
 */
export function DisplayPayment({ payment, rate }: { payment: FeedPayment; rate: number }) {
     const { m } = useTranslations('billing')
     const copy = m.display
     const cash = payment.method === 'cash'
     const methodName = m.methods[payment.method]
     const received = payment.received
     const receivedUsd = received ? received.usd + (rate > 0 ? received.khr / rate : 0) : 0
     const short = received && !payment.change ? Math.max(0, payment.due - receivedUsd) : null
     const change = payment.change

     return (
          <aside
               aria-label={interpolate(copy.payingBy, { method: methodName })}
               className="flex shrink-0 flex-col justify-center gap-5 rounded-3xl bg-brand-700 px-10 py-8 text-white shadow-card lg:min-w-88 lg:flex-2"
          >
               <p className="text-2xl font-medium text-brand-100">
                    {interpolate(copy.payingBy, { method: methodName })}
               </p>

               {payment.parts.length > 0 && (
                    <ul className="space-y-1.5 text-xl text-brand-100">
                         {payment.parts.map((p, i) => (
                              <li
                                   key={i}
                                   className="tabular flex items-center justify-between gap-4"
                              >
                                   <span className="inline-flex items-center gap-2">
                                        <Check aria-hidden className="size-5" />
                                        {m.methods[p.method]}
                                   </span>
                                   <span>{money(p.amount)}</span>
                              </li>
                         ))}
                    </ul>
               )}

               <div>
                    <p className="text-xl text-brand-100">
                         {payment.parts.length > 0 ? copy.leftToPay : copy.toPay}
                    </p>
                    <p className="tabular text-6xl font-bold tracking-tight lg:text-7xl">
                         {money(payment.due)}
                    </p>
                    {rate > 0 && (
                         <p className="tabular text-xl text-brand-100">
                              ≈ {formatMoney(usdToKhr(payment.due, rate), 'KHR')}
                         </p>
                    )}
               </div>

               {cash && received && (
                    <dl className="space-y-3 border-t border-white/20 pt-5">
                         <div className="tabular flex items-baseline justify-between gap-4 text-2xl">
                              <dt className="text-brand-100">{copy.received}</dt>
                              <dd className="font-semibold">
                                   {cashPair(received.usd, received.khr)}
                              </dd>
                         </div>
                         {change ? (
                              <div className="tabular flex items-baseline justify-between gap-4">
                                   <dt className="text-2xl text-brand-100">{copy.change}</dt>
                                   <dd className="text-right">
                                        <span className="block text-5xl font-bold">
                                             {change.usd > 0 || change.khr > 0
                                                  ? cashPair(change.usd, change.khr)
                                                  : money(0)}
                                        </span>
                                        {/* How it goes back, and its worth: "In Riel · = $0.30" */}
                                        {payment.changeIn && (payment.changeWorth ?? 0) > 0 && (
                                             <span className="mt-1 block text-xl text-brand-100">
                                                  {copy.changeIn[payment.changeIn]}
                                                  {change.khr > 0 &&
                                                       ` · = ${money(payment.changeWorth ?? 0)}`}
                                             </span>
                                        )}
                                   </dd>
                              </div>
                         ) : (
                              short !== null &&
                              short > 0 && (
                                   <div className="tabular flex items-baseline justify-between gap-4 text-2xl">
                                        <dt className="text-brand-100">{copy.stillToPay}</dt>
                                        <dd className="font-semibold">{money(short)}</dd>
                                   </div>
                              )
                         )}
                    </dl>
               )}
          </aside>
     )
}
