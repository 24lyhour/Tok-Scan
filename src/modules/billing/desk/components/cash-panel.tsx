'use client'

import { Banknote } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { inputClass } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { cashChange, quickAmounts } from '../../logic/bill'
import { takeCashPayment } from '../actions'

/**
 * Take a cash payment (guide p.14, right pane): the amount to pay, what the guest handed over
 * (typed, or Exact / the next round amounts), the change in USD and ≈ Riel, then Confirm cash.
 * Confirm stays off until enough is received.
 */
export function CashPanel({
     sessionId,
     total,
     rate,
}: {
     sessionId: number
     total: number
     /** KHR per USD (0 = no Riel line) */
     rate: number
}) {
     const { m } = useTranslations('billing')
     const copy = m.desk
     const router = useRouter()
     const [received, setReceived] = useState('')
     const [pending, startTransition] = useTransition()
     const amount = Number(received)
     const change = received.trim() && Number.isFinite(amount) ? cashChange(total, amount) : null
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })

     const confirm = () =>
          startTransition(async () => {
               const result = await takeCashPayment({ sessionId, received: amount })
               if (!result.ok) {
                    toast.error(m.errors[result.error])
                    return
               }
               toast.success(interpolate(copy.paid, { invoice: result.invoice }), {
                    description:
                         result.change > 0
                              ? interpolate(copy.giveBack, { amount: money(result.change) })
                              : undefined,
               })
               router.refresh()
          })

     return (
          <section
               aria-labelledby="cash-title"
               className="space-y-4 rounded-2xl border border-line bg-paper/60 p-4"
          >
               <h3 id="cash-title" className="flex items-center gap-2 font-semibold text-ink">
                    <Banknote aria-hidden className="size-4 text-brand-700" />
                    {copy.cash}
               </h3>
               <p className="flex items-baseline justify-between text-sm text-ink-2">
                    {copy.due}
                    <span className="tabular text-xl font-bold text-ink">{money(total)}</span>
               </p>
               <div>
                    <label
                         htmlFor="cash-received"
                         className="mb-1.5 block text-sm font-medium text-ink"
                    >
                         {copy.received}
                    </label>
                    <input
                         id="cash-received"
                         inputMode="decimal"
                         autoComplete="off"
                         value={received}
                         onChange={(e) => setReceived(e.target.value.replace(/[^\d.]/g, ''))}
                         className={cn(inputClass, 'tabular text-lg')}
                    />
                    <div role="group" aria-label={copy.quick} className="mt-2 flex flex-wrap gap-2">
                         {quickAmounts(total).map((value, i) => (
                              <button
                                   key={value}
                                   type="button"
                                   onClick={() => setReceived(value.toFixed(2))}
                                   className="h-9 rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper"
                              >
                                   {i === 0 ? copy.exact : money(value)}
                              </button>
                         ))}
                    </div>
               </div>
               <p
                    aria-live="polite"
                    className={cn(
                         'flex items-baseline justify-between rounded-xl px-3 py-2 text-sm',
                         change === null ? 'bg-white text-ink-2' : 'bg-success/10 text-brand-700',
                    )}
               >
                    {change === null ? (
                         <span>{received.trim() ? copy.notEnough : copy.change}</span>
                    ) : (
                         <>
                              <span className="font-medium">{copy.change}</span>
                              <span className="tabular text-right">
                                   <span className="block text-lg font-bold">{money(change)}</span>
                                   {rate > 0 && (
                                        <span className="block text-xs">
                                             {interpolate(copy.riel, {
                                                  amount: formatMoney(
                                                       usdToKhr(change, rate),
                                                       'KHR',
                                                  ),
                                             })}
                                        </span>
                                   )}
                              </span>
                         </>
                    )}
               </p>
               <button
                    type="button"
                    disabled={pending || change === null}
                    onClick={confirm}
                    className="h-12 w-full rounded-xl bg-brand-700 px-4 text-[0.9375rem] font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
               >
                    {pending ? copy.saving : interpolate(copy.confirm, { amount: money(total) })}
               </button>
          </section>
     )
}
