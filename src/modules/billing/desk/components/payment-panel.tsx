'use client'

import {
     Banknote,
     CreditCard,
     Delete,
     QrCode,
     Split,
     Wallet,
     X,
     type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type KeyboardEvent, type ReactNode, useEffect, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { inputClass } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'
import { useFeedPart } from '@/shared/lib/use-customer-feed'

import {
     COUNTER_METHODS,
     type CounterMethod,
     PAYMENT_LIMITS,
} from '../../collections/payments/constants'
import { cashPair } from '../../drawer/components/drawer-ui'
import { CounterQrPanel } from './counter-qr'
import {
     CHANGE_MODES,
     cashChange,
     type ChangeMode,
     defaultChangeMode,
     equalShare,
     quickAmounts,
     quickRiel,
     splitChange,
     splitRemaining,
} from '../../logic/bill'
import { KEYPAD_KEYS, pressKey, pressRielKey } from '../../logic/keypad'
import type { PayResult } from '../../server/pay'
import type { SplitPart, TakePaymentInput } from '../../validation/billing.schema'
import { takePayment } from '../actions'

/** One row of method buttons, however many are switched on */
const METHOD_COLUMNS: Record<number, string> = {
     1: 'grid-cols-1',
     2: 'grid-cols-2',
     3: 'grid-cols-3',
     4: 'grid-cols-4',
}

const ICON: Record<CounterMethod, LucideIcon> = {
     cash: Banknote,
     khqr: QrCode,
     card: CreditCard,
     other: Wallet,
}

/** What the cashier typed in Take payment, kept per visit until it is paid */
type Draft = {
     method: CounterMethod
     received: string
     receivedKhr: string
     /** Which field the keypad and the quick amounts fill */
     field: 'usd' | 'khr'
     /** Picked by the cashier; else the default for this change */
     picked: ChangeMode | null
     reference: string
     splitOn: boolean
     parts: SplitPart[]
     /** The next part's amount */
     partAmount: string
     /** Split evenly between this many guests (the next share is typed in after each part) */
     ways: number | null
     savedAt: number
}
const EMPTY_DRAFT: Draft = {
     method: 'cash',
     received: '',
     receivedKhr: '',
     field: 'usd',
     picked: null,
     reference: '',
     splitOn: false,
     parts: [],
     partAmount: '',
     ways: null,
     savedAt: 0,
}
const DRAFT_KEY = 'tok-scan:pay:'
const SPLIT_WAYS = [2, 3, 4] as const
/** A draft left by a visit paid elsewhere (another till, the guest's phone) goes after a day */
function forgetOldDrafts() {
     try {
          const old = Date.now() - 24 * 60 * 60 * 1000
          for (let i = window.localStorage.length - 1; i >= 0; i--) {
               const key = window.localStorage.key(i)
               if (!key?.startsWith(DRAFT_KEY)) continue
               const savedAt = (
                    JSON.parse(window.localStorage.getItem(key) ?? '{}') as Partial<Draft>
               ).savedAt
               if (!savedAt || savedAt < old) window.localStorage.removeItem(key)
          }
     } catch {
          // Storage off or a stray value: nothing to tidy
     }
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
 * - KHQR with ABA PayWay on (`abaQr`, decided 2026-12-08): "Show ABA QR" instead — ABA makes a
 *   QR for the bill, the customer scans it (here, full screen, or on the customer display) and the
 *   sale turns paid by itself once ABA confirms. Not for a split part (those are confirmed by hand).
 * - **Split payment** (decided 2026-12-04): add KHQR / card / other parts, each with its amount;
 *   the last payment (cash with its change, or any method) pays what is left. All of it is saved
 *   at once on Confirm (one invoice, one payment per part) — nothing is kept before.
 */
export function PaymentPanel({
     sessionId,
     total,
     rate,
     drawerOpen,
     rielInDrawer,
     onPaid,
     abaQr = null,
     methods = COUNTER_METHODS,
     submit,
     openDrawer,
}: {
     sessionId: number
     total: number
     /** KHR per USD (0 = no Riel) */
     rate: number
     /** Cash only goes into an open drawer */
     drawerOpen: boolean
     /** Cash with the drawer closed: the Open drawer button, to open it right here (the POS) */
     openDrawer?: ReactNode
     /** Riel the open drawer should hold: change in Riel can't be more (with what was handed over) */
     rielInDrawer: number
     /** Once paid (the POS shows "Paid" with Print receipt); else the page reloads */
     onPaid?: (paid: { invoice: string }) => void
     /** ABA PayWay is on: KHQR shows ABA's QR, confirmed by ABA (who is paid; fake = local test) */
     abaQr?: { payee: string; fake: boolean } | null
     /** The methods switched on for the POS (Payments (sidebar)); Other is always there */
     methods?: readonly CounterMethod[]
     /**
      * Instead of the server's Take payment (the POS with no internet: saved on the device);
      * the page isn't reloaded after it
      */
     submit?: (input: TakePaymentInput) => Promise<PayResult>
}) {
     const { m } = useTranslations('billing')
     const copy = m.desk
     const posCopy = m.pos
     const router = useRouter()
     const [pending, startTransition] = useTransition()
     // What the cashier typed, kept on this device per visit until it is paid (closing the sheet,
     // a reload or a crash loses nothing)
     const [saved, setDraft, clearDraft] = usePersistedState<Draft>(
          `${DRAFT_KEY}${sessionId}`,
          EMPTY_DRAFT,
     )
     const patch = (next: Partial<Draft> | ((d: Draft) => Partial<Draft>)) =>
          setDraft((d) => ({
               ...EMPTY_DRAFT,
               ...d,
               ...(typeof next === 'function' ? next(d) : next),
               savedAt: Date.now(),
          }))
     useEffect(() => forgetOldDrafts(), [])
     // Over the defaults: a draft saved by an older version still works
     const draft: Draft = { ...EMPTY_DRAFT, ...saved }
     const { received, receivedKhr, field, picked, reference, splitOn, partAmount, ways } = draft
     // The method picked (a draft's, switched off since: the first one on)
     const method = methods.includes(draft.method) ? draft.method : (methods[0] ?? 'other')
     const setMethod = (v: CounterMethod) => patch({ method: v })
     const setReceived = (v: string) => patch({ received: v })
     const setReceivedKhr = (v: string) => patch({ receivedKhr: v })
     const setField = (v: Draft['field']) => patch({ field: v })
     const setPicked = (v: ChangeMode) => patch({ picked: v })
     const setReference = (v: string) => patch({ reference: v })
     const setPartAmount = (v: string) => patch({ partAmount: v, ways: null })
     // Split payment: the parts added so far — dropped if the bill changed under them (a part
     // can't be more than the new total)
     const parts =
          Array.isArray(draft.parts) &&
          draft.parts.length &&
          splitRemaining(total, draft.parts) !== null
               ? draft.parts
               : []
     // What the last payment pays: all of it, or what the parts leave
     const due = (parts.length ? splitRemaining(total, parts) : total) ?? 0
     const paidSoFar = Math.round((total - due) * 100) / 100
     const riel = rate > 0
     const usd = Number(received || 0)
     const khr = riel ? Number(receivedKhr || 0) : 0
     const entered = received.trim() !== '' || (riel && receivedKhr.trim() !== '')
     const owed =
          entered && Number.isFinite(usd) && Number.isFinite(khr)
               ? cashChange(due, { usd, khr }, rate)
               : null
     const rielAvailable = rielInDrawer + khr
     const mode = picked ?? defaultChangeMode(owed ?? 0, rate, rielAvailable)
     const change = owed === null ? null : splitChange(owed, rate, mode)
     const rielShort = change !== null && change.khr > rielAvailable
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const cash = method === 'cash'
     // KHQR through ABA: ABA confirms it, not the cashier (the whole bill, not a split part)
     const abaFlow = abaQr !== null && method === 'khqr' && !splitOn && parts.length === 0
     const ready =
          due > 0 &&
          (cash
               ? drawerOpen && change !== null && !rielShort
               : method !== 'other' || reference.trim() !== '')
     // The customer display follows the payment being taken: the method, what is left after the
     // split parts, and for cash what was handed over and the change (ABA's QR shows itself)
     useFeedPart(
          'payment',
          abaFlow || total <= 0
               ? null
               : {
                      method,
                      total,
                      parts: parts.map((p) => ({ method: p.method, amount: p.amount })),
                      due,
                      received: cash && entered ? { usd: usd || 0, khr: khr || 0 } : null,
                      change: cash ? change : null,
                      ...(cash && owed !== null ? { changeIn: mode, changeWorth: owed } : {}),
                 },
     )
     // Split: the next part (a KHQR / card / other amount less than what is left)
     const part = Number(partAmount || 0)
     const partTooMuch = partAmount.trim() !== '' && part >= due
     const canAddPart =
          !cash &&
          part > 0 &&
          !partTooMuch &&
          parts.length < PAYMENT_LIMITS.parts &&
          (method !== 'other' || reference.trim() !== '')
     const addPart = () => {
          if (!canAddPart) return
          const amount = Math.round(part * 100) / 100
          const next = [...parts, { method, amount, reference: reference.trim() }]
          const left = splitRemaining(total, next) ?? 0
          // Split evenly: the next guest's share is typed in already — not for the last guest,
          // who pays what is left as the last payment
          const share = ways && next.length < ways - 1 ? equalShare(total, ways) : 0
          patch({
               parts: next,
               partAmount: share > 0 && share < left ? share.toFixed(2) : '',
               reference: '',
          })
     }
     const removePart = (i: number) => patch({ parts: parts.filter((_, j) => j !== i) })
     const toggleSplit = () => patch({ splitOn: !splitOn, parts: [], partAmount: '', ways: null })
     // Split evenly between 2, 3, 4 guests: each pays the same (the cents left go on the last)
     const pickWays = (n: number) => patch({ ways: n, partAmount: equalShare(total, n).toFixed(2) })
     // Enter adds the part (amount or reference field)
     const addOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key !== 'Enter' || !splitOn || cash) return
          e.preventDefault()
          addPart()
     }

     const confirm = () =>
          startTransition(async () => {
               const result = await (submit ?? takePayment)(
                    cash
                         ? {
                                sessionId,
                                parts,
                                method,
                                received: usd,
                                receivedKhr: khr,
                                changeIn: mode,
                           }
                         : { sessionId, parts, method, reference: reference.trim() },
               )
               if (!result.ok) {
                    toast.error(m.errors[result.error])
                    // Paid already (another till): what was typed here is of no use
                    if (result.error === 'alreadyPaid') clearDraft()
                    return
               }
               clearDraft()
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
               if (!submit) router.refresh()
          })

     // Paid through ABA's QR: the same as a confirmed payment
     const paidByAba = (invoice: string) => {
          clearDraft()
          if (onPaid) onPaid({ invoice })
          else toast.success(interpolate(copy.paid, { invoice }))
          router.refresh()
     }

     // The keypad types into the field last tapped (cash), or the part's amount (split, KHQR / card / other)
     const press = (key: (typeof KEYPAD_KEYS)[number]) =>
          patch((d) =>
               !cash
                    ? { partAmount: pressKey(d.partAmount, key), ways: null }
                    : d.field === 'khr'
                      ? { receivedKhr: pressRielKey(d.receivedKhr, key) }
                      : { received: pressKey(d.received, key) },
          )
     const keypad = (
          <div role="group" aria-label={posCopy.keypad} className="mt-2 grid grid-cols-3 gap-1.5">
               {KEYPAD_KEYS.map((key) => (
                    <button
                         key={key}
                         type="button"
                         aria-label={key === 'back' ? posCopy.backspace : key}
                         onClick={() => press(key)}
                         className="tabular flex h-11 items-center justify-center rounded-xl border border-line bg-white text-lg font-semibold text-ink hover:bg-paper active:bg-brand-50"
                    >
                         {key === 'back' ? <Delete aria-hidden className="size-5" /> : key}
                    </button>
               ))}
          </div>
     )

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
               <div
                    role="radiogroup"
                    aria-label={copy.method}
                    className={cn('grid gap-2', METHOD_COLUMNS[methods.length] ?? 'grid-cols-4')}
               >
                    {methods.map((id) => {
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
                                        rate: rate.toLocaleString('en-US'),
                                   })}
                              </span>
                         )}
                    </span>
               </p>
               <div className="space-y-2">
                    <button
                         type="button"
                         aria-pressed={splitOn}
                         onClick={toggleSplit}
                         className={cn(chip(splitOn), 'inline-flex items-center gap-1.5')}
                    >
                         <Split aria-hidden className="size-4" />
                         {splitOn ? copy.split.cancel : copy.split.button}
                    </button>
                    {splitOn && (
                         <div className="space-y-2 rounded-xl border border-line bg-paper/60 p-3">
                              <p className="text-xs text-ink-2">{copy.split.hint}</p>
                              <div
                                   role="group"
                                   aria-label={copy.split.equal}
                                   className="flex flex-wrap items-center gap-2"
                              >
                                   <span className="text-xs font-medium text-ink-2">
                                        {copy.split.equal}
                                   </span>
                                   {SPLIT_WAYS.map((n) => {
                                        const share = equalShare(total, n)
                                        return (
                                             <button
                                                  key={n}
                                                  type="button"
                                                  aria-pressed={ways === n}
                                                  aria-label={interpolate(copy.split.ways, {
                                                       count: n,
                                                       amount: money(share),
                                                  })}
                                                  disabled={share <= 0 || share >= due}
                                                  onClick={() => pickWays(n)}
                                                  className={cn(
                                                       chip(ways === n),
                                                       'tabular disabled:opacity-40',
                                                  )}
                                             >
                                                  ÷{n} · {money(share)}
                                             </button>
                                        )
                                   })}
                              </div>
                              {cash && (
                                   <p className="text-xs text-ink-2">{copy.split.pickMethod}</p>
                              )}
                              {parts.length > 0 && (
                                   <ul aria-label={copy.split.parts} className="space-y-1">
                                        {parts.map((p, i) => (
                                             <li
                                                  key={i}
                                                  className="flex items-center justify-between gap-2 rounded-lg bg-white px-2 py-1 text-sm"
                                             >
                                                  <span className="min-w-0 truncate text-ink">
                                                       {m.methods[p.method]}
                                                       {p.reference && (
                                                            <span className="text-xs text-ink-3">
                                                                 {' '}
                                                                 · {p.reference}
                                                            </span>
                                                       )}
                                                  </span>
                                                  <span className="flex shrink-0 items-center gap-1">
                                                       <span className="tabular font-semibold text-ink">
                                                            {money(p.amount)}
                                                       </span>
                                                       <button
                                                            type="button"
                                                            aria-label={interpolate(
                                                                 copy.split.remove,
                                                                 {
                                                                      method: m.methods[p.method],
                                                                      amount: money(p.amount),
                                                                 },
                                                            )}
                                                            onClick={() => removePart(i)}
                                                            className="flex size-7 items-center justify-center rounded-md text-ink-3 hover:bg-paper hover:text-error"
                                                       >
                                                            <X aria-hidden className="size-4" />
                                                       </button>
                                                  </span>
                                             </li>
                                        ))}
                                   </ul>
                              )}
                              <div
                                   role="progressbar"
                                   aria-label={copy.split.progress}
                                   aria-valuemin={0}
                                   aria-valuemax={total}
                                   aria-valuenow={paidSoFar}
                                   aria-valuetext={interpolate(copy.split.paidOf, {
                                        paid: money(paidSoFar),
                                        total: money(total),
                                   })}
                                   className="h-2 overflow-hidden rounded-full bg-line"
                              >
                                   <div
                                        className="h-full rounded-full bg-brand-700 transition-[width]"
                                        style={{
                                             width: `${total > 0 ? Math.min(100, (paidSoFar / total) * 100) : 0}%`,
                                        }}
                                   />
                              </div>
                              <p className="flex items-baseline justify-between gap-3 text-sm font-semibold text-ink">
                                   <span>
                                        {copy.split.left}
                                        <span className="tabular block text-xs font-normal text-ink-2">
                                             {interpolate(copy.split.paidOf, {
                                                  paid: money(paidSoFar),
                                                  total: money(total),
                                             })}
                                        </span>
                                   </span>
                                   <span className="tabular text-lg">{money(due)}</span>
                              </p>
                         </div>
                    )}
               </div>

               {cash && !drawerOpen ? (
                    // Cash needs an open drawer: open it right here, then pay (decided 2026-12-17)
                    <div
                         role="status"
                         className="space-y-3 rounded-2xl border border-saffron-300 bg-saffron-50 p-4"
                    >
                         <p className="flex items-start gap-2 font-semibold text-ink">
                              <Wallet
                                   aria-hidden
                                   className="mt-0.5 size-5 shrink-0 text-brand-700"
                              />
                              {m.drawer.closedTitle}
                         </p>
                         <p className="text-sm text-ink-2">{copy.drawerClosedPay}</p>
                         {openDrawer ?? (
                              <Link
                                   href={APP_ROUTES.cashDrawer}
                                   className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800"
                              >
                                   {copy.openDrawerLink}
                              </Link>
                         )}
                    </div>
               ) : cash ? (
                    <>
                         <div>
                              <div className={cn('grid gap-2', riel && 'grid-cols-2')}>
                                   {receivedField('usd')}
                                   {riel && receivedField('khr')}
                              </div>
                              {keypad}
                              <div
                                   role="group"
                                   aria-label={copy.quick}
                                   className="mt-2 flex flex-wrap gap-2"
                              >
                                   {field === 'khr'
                                        ? quickRiel(due, rate).map((value, i) => (
                                               <button
                                                    key={value}
                                                    type="button"
                                                    onClick={() =>
                                                         patch({
                                                              receivedKhr: String(value),
                                                              received: '',
                                                         })
                                                    }
                                                    className={chip(false)}
                                               >
                                                    {i === 0
                                                         ? copy.exactKhr
                                                         : formatMoney(value, 'KHR')}
                                               </button>
                                          ))
                                        : quickAmounts(due).map((value, i) => (
                                               <button
                                                    key={value}
                                                    type="button"
                                                    onClick={() =>
                                                         patch({
                                                              received: value.toFixed(2),
                                                              receivedKhr: '',
                                                         })
                                                    }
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
                                                            rate: rate.toLocaleString('en-US'),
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
               ) : abaFlow && abaQr ? (
                    <CounterQrPanel
                         sessionId={sessionId}
                         amount={due}
                         payee={abaQr.payee}
                         fake={abaQr.fake}
                         onPaid={paidByAba}
                    />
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
                              onKeyDown={addOnEnter}
                              className={inputClass}
                         />
                         {splitOn && (
                              <>
                                   <label
                                        htmlFor="pay-part-amount"
                                        className="block text-sm font-medium text-ink"
                                   >
                                        {copy.split.amount}
                                   </label>
                                   <div className="flex gap-2">
                                        <input
                                             id="pay-part-amount"
                                             inputMode="decimal"
                                             autoComplete="off"
                                             value={partAmount}
                                             placeholder={due.toFixed(2)}
                                             onChange={(e) =>
                                                  setPartAmount(
                                                       e.target.value.replace(/[^\d.]/g, ''),
                                                  )
                                             }
                                             onKeyDown={addOnEnter}
                                             className={cn(inputClass, 'tabular flex-1 text-lg')}
                                        />
                                        <button
                                             type="button"
                                             disabled={!canAddPart}
                                             onClick={addPart}
                                             className="h-11 shrink-0 rounded-xl border border-brand-700 px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-40"
                                        >
                                             {interpolate(copy.split.add, {
                                                  method: m.methods[method],
                                                  amount: money(part > 0 ? part : 0),
                                             })}
                                        </button>
                                   </div>
                                   {partTooMuch && (
                                        <p className="text-xs text-error">{copy.split.tooMuch}</p>
                                   )}
                                   {keypad}
                              </>
                         )}
                    </div>
               )}
               {!abaFlow && (
                    <button
                         type="button"
                         disabled={pending || !ready}
                         onClick={confirm}
                         className="h-12 w-full rounded-xl bg-brand-700 px-4 text-[0.9375rem] font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                         {pending
                              ? copy.saving
                              : interpolate(copy.confirm[method], { amount: money(due) })}
                    </button>
               )}
               <p className="text-center text-xs text-ink-2">{posCopy.closeHint}</p>
          </section>
     )
}
