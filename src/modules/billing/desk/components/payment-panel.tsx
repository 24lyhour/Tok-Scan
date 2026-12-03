'use client'

import { Banknote, CreditCard, Delete, QrCode, Wallet, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { inputClass } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import {
     COUNTER_METHODS,
     type CounterMethod,
     PAYMENT_LIMITS,
} from '../../collections/payments/constants'
import { cashChange, quickAmounts } from '../../logic/bill'
import { KEYPAD_KEYS, pressKey } from '../../logic/keypad'
import { takePayment } from '../actions'

const ICON: Record<CounterMethod, LucideIcon> = {
     cash: Banknote,
     khqr: QrCode,
     card: CreditCard,
     other: Wallet,
}

/**
 * Take payment (guide p.14; on the POS in the Charge sheet): the method tiles Cash / KHQR / Card / Other, then
 * - Cash: what the guest handed over (typed, the keypad, or Exact / the next round amounts), the
 *   change in USD and ≈ Riel — only while the cash drawer is open;
 * - KHQR / card / other: staff check the money arrived (bank app, terminal, wallet), note the
 *   reference if they like (Other: which wallet — required), and confirm.
 */
export function PaymentPanel({
     sessionId,
     total,
     rate,
     drawerOpen,
     onPaid,
}: {
     sessionId: number
     total: number
     /** KHR per USD (0 = no Riel line) */
     rate: number
     /** Cash only goes into an open drawer */
     drawerOpen: boolean
     /** Once paid (the POS moves on to a new sale); else the page reloads */
     onPaid?: () => void
}) {
     const { m } = useTranslations('billing')
     const copy = m.desk
     const posCopy = m.pos
     const router = useRouter()
     const [method, setMethod] = useState<CounterMethod>('cash')
     const [received, setReceived] = useState('')
     const [reference, setReference] = useState('')
     const [pending, startTransition] = useTransition()
     const amount = Number(received)
     const change = received.trim() && Number.isFinite(amount) ? cashChange(total, amount) : null
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const cash = method === 'cash'
     const ready = cash
          ? drawerOpen && change !== null
          : method !== 'other' || reference.trim() !== ''

     const confirm = () =>
          startTransition(async () => {
               const result = await takePayment(
                    cash
                         ? { sessionId, method, received: amount }
                         : { sessionId, method, reference: reference.trim() },
               )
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
               onPaid?.()
               router.refresh()
          })

     return (
          <section aria-labelledby="pay-title" className="space-y-4">
               {/* The sheet's title says it already */}
               <h3 id="pay-title" className="sr-only">
                    {copy.pay}
               </h3>
               <div role="radiogroup" aria-label={copy.method} className="grid grid-cols-4 gap-2">
                    {COUNTER_METHODS.map((id) => {
                         const Icon = ICON[id]
                         const active = id === method
                         return (
                              <button
                                   key={id}
                                   type="button"
                                   role="radio"
                                   aria-checked={active}
                                   onClick={() => setMethod(id)}
                                   className={cn(
                                        'flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-xs font-semibold',
                                        active
                                             ? 'border-brand-700 bg-brand-50 text-brand-700'
                                             : 'border-line bg-white text-ink hover:bg-paper',
                                   )}
                              >
                                   <Icon aria-hidden className="size-5" />
                                   {m.methods[id]}
                              </button>
                         )
                    })}
               </div>
               <p className="flex items-baseline justify-between text-sm text-ink-2">
                    {copy.due}
                    <span className="tabular text-xl font-bold text-ink">{money(total)}</span>
               </p>

               {cash && !drawerOpen ? (
                    <p className="rounded-xl bg-saffron-50 px-3 py-2 text-sm text-ink">
                         {m.errors.drawerClosed}{' '}
                         <Link
                              href={APP_ROUTES.cashDrawer}
                              className="font-semibold text-brand-700 underline"
                         >
                              {copy.openDrawerLink}
                         </Link>
                    </p>
               ) : cash ? (
                    <>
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
                                   onChange={(e) =>
                                        setReceived(e.target.value.replace(/[^\d.]/g, ''))
                                   }
                                   className={cn(inputClass, 'tabular text-lg')}
                              />
                              <div
                                   role="group"
                                   aria-label={posCopy.keypad}
                                   className="mt-2 grid grid-cols-3 gap-1.5"
                              >
                                   {KEYPAD_KEYS.map((key) => (
                                        <button
                                             key={key}
                                             type="button"
                                             aria-label={key === 'back' ? posCopy.backspace : key}
                                             onClick={() => setReceived((v) => pressKey(v, key))}
                                             className="tabular flex h-11 items-center justify-center rounded-xl border border-line bg-white text-lg font-semibold text-ink hover:bg-paper active:bg-brand-50"
                                        >
                                             {key === 'back' ? (
                                                  <Delete aria-hidden className="size-5" />
                                             ) : (
                                                  key
                                             )}
                                        </button>
                                   ))}
                              </div>
                              <div
                                   role="group"
                                   aria-label={copy.quick}
                                   className="mt-2 flex flex-wrap gap-2"
                              >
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
                                   change === null
                                        ? 'bg-white text-ink-2'
                                        : 'bg-success/10 text-brand-700',
                              )}
                         >
                              {change === null ? (
                                   <span>{received.trim() ? copy.notEnough : copy.change}</span>
                              ) : (
                                   <>
                                        <span className="font-medium">{copy.change}</span>
                                        <span className="tabular text-right">
                                             <span className="block text-lg font-bold">
                                                  {money(change)}
                                             </span>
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
                    </>
               ) : (
                    <div className="space-y-2">
                         <p className="text-sm text-ink-2">{copy.methodHint[method]}</p>
                         <label
                              htmlFor="pay-reference"
                              className="block text-sm font-medium text-ink"
                         >
                              {copy.reference[method]}
                         </label>
                         <input
                              id="pay-reference"
                              autoComplete="off"
                              maxLength={PAYMENT_LIMITS.reference}
                              value={reference}
                              onChange={(e) => setReference(e.target.value)}
                              className={inputClass}
                         />
                    </div>
               )}
               <button
                    type="button"
                    disabled={pending || !ready}
                    onClick={confirm}
                    className="h-12 w-full rounded-xl bg-brand-700 px-4 text-[0.9375rem] font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
               >
                    {pending
                         ? copy.saving
                         : interpolate(copy.confirm[method], { amount: money(total) })}
               </button>
               <p className="text-center text-xs text-ink-2">{posCopy.closeHint}</p>
          </section>
     )
}
