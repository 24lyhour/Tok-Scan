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
import { cashPair } from '../../drawer/components/drawer-ui'
import {
     CHANGE_MODES,
     cashChange,
     type ChangeMode,
     defaultChangeMode,
     quickAmounts,
     quickRiel,
     splitChange,
} from '../../logic/bill'
import { KEYPAD_KEYS, pressKey, pressRielKey } from '../../logic/keypad'
import { takePayment } from '../actions'

const ICON: Record<CounterMethod, LucideIcon> = {
     cash: Banknote,
     khqr: QrCode,
     card: CreditCard,
     other: Wallet,
}

const chip = (on: boolean) =>
     cn(
          'h-9 rounded-full border px-3 text-sm font-semibold',
          on
               ? 'border-brand-700 bg-brand-50 text-brand-700'
               : 'border-line bg-white text-ink hover:bg-paper',
     )

/**
 * Take payment (guide p.14; on the POS in the Charge sheet): the method tiles Cash / KHQR / Card / Other, then
 * - Cash: what the guest handed over — dollars and / or Riel (decision 2026-12-03), typed, on the
 *   keypad (it types into the field last tapped) or Exact / round amounts — then the change and
 *   how it goes back: dollars + Riel (whole dollars, the cents in Riel: the usual way, when the
 *   drawer has the Riel), dollars, or Riel. Only while the cash drawer is open;
 * - KHQR / card / other: staff check the money arrived (bank app, terminal, wallet), note the
 *   reference if they like (Other: which wallet — required), and confirm.
 */
export function PaymentPanel({
     sessionId,
     total,
     rate,
     drawerOpen,
     rielInDrawer,
     onPaid,
}: {
     sessionId: number
     total: number
     /** KHR per USD (0 = no Riel) */
     rate: number
     /** Cash only goes into an open drawer */
     drawerOpen: boolean
     /** Riel the open drawer should hold: change in Riel can't be more (with what was handed over) */
     rielInDrawer: number
     /** Once paid (the POS shows "Paid" with Print receipt); else the page reloads */
     onPaid?: (paid: { invoice: string }) => void
}) {
     const { m } = useTranslations('billing')
     const copy = m.desk
     const posCopy = m.pos
     const router = useRouter()
     const [method, setMethod] = useState<CounterMethod>('cash')
     const [received, setReceived] = useState('')
     const [receivedKhr, setReceivedKhr] = useState('')
     // Which field the keypad and the quick amounts fill
     const [field, setField] = useState<'usd' | 'khr'>('usd')
     // Picked by the cashier; else the default for this change
     const [picked, setPicked] = useState<ChangeMode | null>(null)
     const [reference, setReference] = useState('')
     const [pending, startTransition] = useTransition()
     const riel = rate > 0
     const usd = Number(received || 0)
     const khr = riel ? Number(receivedKhr || 0) : 0
     const entered = received.trim() !== '' || (riel && receivedKhr.trim() !== '')
     const owed =
          entered && Number.isFinite(usd) && Number.isFinite(khr)
               ? cashChange(total, { usd, khr }, rate)
               : null
     const rielAvailable = rielInDrawer + khr
     const mode = picked ?? defaultChangeMode(owed ?? 0, rate, rielAvailable)
     const change = owed === null ? null : splitChange(owed, rate, mode)
     const rielShort = change !== null && change.khr > rielAvailable
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const cash = method === 'cash'
     const ready = cash
          ? drawerOpen && change !== null && !rielShort
          : method !== 'other' || reference.trim() !== ''

     const confirm = () =>
          startTransition(async () => {
               const result = await takePayment(
                    cash
                         ? { sessionId, method, received: usd, receivedKhr: khr, changeIn: mode }
                         : { sessionId, method, reference: reference.trim() },
               )
               if (!result.ok) {
                    toast.error(m.errors[result.error])
                    return
               }
               // The POS shows "Paid" itself (change, Print receipt); elsewhere a toast says it
               if (onPaid) {
                    onPaid({ invoice: result.invoice })
               } else {
                    const back = result.change
                    toast.success(interpolate(copy.paid, { invoice: result.invoice }), {
                         description:
                              back.usd > 0 || back.khr > 0
                                   ? interpolate(copy.giveBack, {
                                          amount: cashPair(back.usd, back.khr),
                                     })
                                   : undefined,
                    })
               }
               router.refresh()
          })

     const press = (key: (typeof KEYPAD_KEYS)[number]) =>
          field === 'khr'
               ? setReceivedKhr((v) => pressRielKey(v, key))
               : setReceived((v) => pressKey(v, key))

     const receivedField = (which: 'usd' | 'khr') => {
          const isUsd = which === 'usd'
          const value = isUsd ? received : receivedKhr
          return (
               <div>
                    <label
                         htmlFor={`cash-received-${which}`}
                         className="mb-1.5 block text-sm font-medium text-ink"
                    >
                         {isUsd ? copy.received : copy.receivedKhr}
                    </label>
                    <input
                         id={`cash-received-${which}`}
                         inputMode={isUsd ? 'decimal' : 'numeric'}
                         autoComplete="off"
                         value={value}
                         onFocus={() => setField(which)}
                         onChange={(e) =>
                              isUsd
                                   ? setReceived(e.target.value.replace(/[^\d.]/g, ''))
                                   : setReceivedKhr(e.target.value.replace(/\D/g, ''))
                         }
                         className={cn(
                              inputClass,
                              'tabular text-lg',
                              riel &&
                                   field === which &&
                                   'border-brand-700 ring-2 ring-brand-700/20',
                         )}
                    />
               </div>
          )
     }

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
                    <span className="tabular text-right text-xl font-bold text-ink">
                         {money(total)}
                         {riel && (
                              <span className="block text-xs font-medium text-ink-2">
                                   {interpolate(copy.riel, {
                                        amount: formatMoney(usdToKhr(total, rate), 'KHR'),
                                   })}
                              </span>
                         )}
                    </span>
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
                              <div className={cn('grid gap-2', riel && 'grid-cols-2')}>
                                   {receivedField('usd')}
                                   {riel && receivedField('khr')}
                              </div>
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
                                             onClick={() => press(key)}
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
                                   {field === 'khr'
                                        ? quickRiel(total, rate).map((value, i) => (
                                               <button
                                                    key={value}
                                                    type="button"
                                                    onClick={() => {
                                                         setReceivedKhr(String(value))
                                                         setReceived('')
                                                    }}
                                                    className={chip(false)}
                                               >
                                                    {i === 0
                                                         ? copy.exactKhr
                                                         : formatMoney(value, 'KHR')}
                                               </button>
                                          ))
                                        : quickAmounts(total).map((value, i) => (
                                               <button
                                                    key={value}
                                                    type="button"
                                                    onClick={() => {
                                                         setReceived(value.toFixed(2))
                                                         setReceivedKhr('')
                                                    }}
                                                    className={chip(false)}
                                               >
                                                    {i === 0 ? copy.exact : money(value)}
                                               </button>
                                          ))}
                              </div>
                         </div>
                         <div
                              aria-live="polite"
                              className={cn(
                                   'space-y-2 rounded-xl px-3 py-2 text-sm',
                                   change === null
                                        ? 'bg-white text-ink-2'
                                        : rielShort
                                          ? 'bg-saffron-50 text-ink'
                                          : 'bg-success/10 text-brand-700',
                              )}
                         >
                              {change === null || owed === null ? (
                                   <p>{entered ? copy.notEnough : copy.change}</p>
                              ) : (
                                   <p className="flex items-baseline justify-between gap-3">
                                        <span className="font-medium">{copy.change}</span>
                                        <span className="tabular text-right">
                                             <span className="block text-lg font-bold">
                                                  {cashPair(change.usd, change.khr)}
                                             </span>
                                             {riel && change.khr > 0 && (
                                                  <span className="block text-xs">
                                                       {interpolate(copy.changeWorth, {
                                                            amount: money(owed),
                                                       })}
                                                  </span>
                                             )}
                                             {riel && change.khr === 0 && owed > 0 && (
                                                  <span className="block text-xs">
                                                       {interpolate(copy.riel, {
                                                            amount: formatMoney(
                                                                 usdToKhr(owed, rate),
                                                                 'KHR',
                                                            ),
                                                       })}
                                                  </span>
                                             )}
                                        </span>
                                   </p>
                              )}
                              {riel && owed !== null && owed > 0 && (
                                   <div
                                        role="radiogroup"
                                        aria-label={copy.changeIn}
                                        className="flex flex-wrap items-center gap-2"
                                   >
                                        <span className="text-xs text-ink-2">{copy.changeIn}</span>
                                        {CHANGE_MODES.map((id) => (
                                             <button
                                                  key={id}
                                                  type="button"
                                                  role="radio"
                                                  aria-checked={mode === id}
                                                  onClick={() => setPicked(id)}
                                                  className={chip(mode === id)}
                                             >
                                                  {copy.changeModes[id]}
                                             </button>
                                        ))}
                                   </div>
                              )}
                              {rielShort && <p>{m.errors.notEnoughRiel}</p>}
                         </div>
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
