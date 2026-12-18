'use client'

import { Coffee, History, LogIn, LogOut, Wallet } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { shownCurrencies } from '@/modules/tenancy/rules'
import { Field, FormAlert, inputClass } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { Note } from '@/shared/components/ui/note'
import { formatTime, interpolate } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'

import {
     cashPair,
     isBlankAmount,
     money,
     PRIMARY,
     SECONDARY,
     signedMoney,
     typedAmount,
} from '../../drawer/components/drawer-ui'
import { CountByNotes } from '../../drawer/components/note-grid'
import type {
     OfflineCash,
     OfflineShift,
     OfflineShiftEvent,
     OfflineShiftNow,
} from '../../logic/offline-sale'

type Step = OfflineShiftEvent['step']
type Amounts = { usd: string; khr: string }

const CLOCK_IN_KEY = 'tok-scan-offline-clock-in'
const COUNT_KEY = 'tok-scan-offline-count'

/** Cash as the fields' text: "120.00" / "40000" */
const textOf = (c: OfflineCash): Amounts => ({
     usd: c.usd.toFixed(2),
     khr: String(Math.round(c.khr)),
})

/** One amount box: dollars (with cents) or Riel; required — after a try, an empty one says so */
function AmountBox({
     id,
     label,
     value,
     onChange,
     decimal,
     error,
}: {
     id: string
     label: string
     value: string
     onChange: (v: string) => void
     decimal: boolean
     error?: string
}) {
     return (
          <Field id={id} label={label} required error={error}>
               <input
                    id={id}
                    inputMode={decimal ? 'decimal' : 'numeric'}
                    autoComplete="off"
                    required
                    aria-invalid={error ? true : undefined}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className={cn(inputClass, 'tabular')}
               />
          </Field>
     )
}

/**
 * My shift tab of the offline register (decided 2026-12-17; the staff member signed in on this
 * device only): where their shift is now, and Clock in, Start / End break and Clock out with no
 * internet — each kept on this device at its time and sent once the internet is back. Staff who
 * take cash open their drawer at clock in (going on from the cash the last shift left, counted, or
 * a new drawer with the starting cash typed) and count it at clock out (the expected cash, the
 * difference, a note when it differs; all of it stays for the next shift). Typed amounts are kept
 * till saved or cancelled.
 */
export function OfflineMyShift({
     shift,
     now,
     carry,
     onTap,
}: {
     /** As the POS saved it (name, currencies …) */
     shift: OfflineShift
     /** With this device's offline taps and sales */
     now: OfflineShiftNow & { shift: OfflineShift }
     /** The last shift's cash can still be gone on from (no drawer opened since) */
     carry: OfflineShift['carry']
     onTap: (step: Step) => Promise<boolean>
}) {
     const { m, locale } = useTranslations('staff')
     const billing = useTranslations('billing').m
     const common = useTranslations('common').m
     const copy = m.myShift
     const offline = billing.offline.shift
     const state = now.shift
     const drawer = now.drawer
     const time = (iso: string) => formatTime(clockAtRestaurant(new Date(iso)).time, locale)
     const [busy, setBusy] = useState(false)

     // Clock in: from the last shift's cash, or a new drawer
     const [start, setStart, clearStart] = usePersistedState<{
          mode: 'carry' | 'new'
          amount: Amounts
          tried: boolean
     }>(`${CLOCK_IN_KEY}-${shift.staffId}`, {
          mode: carry ? 'carry' : 'new',
          amount: carry ? textOf(carry.left) : { usd: '', khr: '' },
          tried: false,
     })
     // Clock out: the count (null: not counting)
     const [count, setCount, clearCount] = usePersistedState<{
          amount: Amounts
          note: string
          tried: boolean
     } | null>(`${COUNT_KEY}-${shift.staffId}`, null)

     const tap = async (step: Step, done: string) => {
          setBusy(true)
          const saved = await onTap(step)
          setBusy(false)
          if (saved) toast.success(done)
          return saved
     }

     /* ───────── clock in ───────── */
     const needsDrawer = shift.takesCash && !drawer
     const mode = start.mode === 'carry' && carry ? 'carry' : 'new'
     // The last shift's cash went meanwhile: start over on a new drawer, nothing typed
     const startAmount = start.mode === mode ? start.amount : { usd: '', khr: '' }
     const startShown = shownCurrencies(
          shift.currencies,
          mode === 'carry' && carry ? carry.left : { usd: 0, khr: 0 },
     )
     const startMissing = {
          usd: startShown.usd && isBlankAmount(startAmount.usd),
          khr: startShown.khr && isBlankAmount(startAmount.khr),
     }
     const pickMode = (next: 'carry' | 'new') =>
          setStart({
               mode: next,
               amount: next === 'carry' && carry ? textOf(carry.left) : { usd: '', khr: '' },
               tried: false,
          })
     const startUsd = startShown.usd ? typedAmount(startAmount.usd) : 0
     const startKhr = startShown.khr ? typedAmount(startAmount.khr) : 0
     const carryDiff =
          mode === 'carry' && carry && startUsd !== null && startKhr !== null
               ? {
                      usd: Math.round((startUsd - carry.left.usd) * 100) / 100,
                      khr: Math.round(startKhr - carry.left.khr),
                 }
               : { usd: 0, khr: 0 }

     const clockIn = async () => {
          if (needsDrawer) {
               if (startMissing.usd || startMissing.khr) {
                    setStart({ mode, amount: startAmount, tried: true })
                    return
               }
               if (startUsd === null || startKhr === null) {
                    toast.error(m.errors.amountInvalid)
                    return
               }
          }
          const saved = await tap(
               {
                    kind: 'clockIn',
                    drawer: needsDrawer
                         ? {
                                start: mode,
                                fromDrawerId: mode === 'carry' && carry ? carry.id : null,
                                usd: startUsd ?? 0,
                                khr: Math.round(startKhr ?? 0),
                           }
                         : null,
               },
               offline.clockedIn,
          )
          if (saved) clearStart()
     }

     /* ───────── clock out ───────── */
     const countsDrawer = shift.takesCash && drawer !== null
     const countShown = shownCurrencies(shift.currencies, drawer ?? { usd: 0, khr: 0 })
     const counted = count
          ? {
                 usd: countShown.usd ? typedAmount(count.amount.usd) : 0,
                 khr: countShown.khr ? typedAmount(count.amount.khr) : 0,
            }
          : null
     const countMissing = count
          ? {
                 usd: countShown.usd && isBlankAmount(count.amount.usd),
                 khr: countShown.khr && isBlankAmount(count.amount.khr),
            }
          : { usd: false, khr: false }
     const difference =
          drawer && counted && counted.usd !== null && counted.khr !== null
               ? {
                      usd: Math.round((counted.usd - drawer.usd) * 100) / 100,
                      khr: Math.round(counted.khr - drawer.khr),
                 }
               : { usd: 0, khr: 0 }
     const differs = difference.usd !== 0 || difference.khr !== 0
     // Counting the drawer at clock out (the form shows instead of the buttons)
     const counting = countsDrawer && count !== null

     const clockOut = async () => {
          if (countsDrawer && !count) {
               // First tap: count the drawer
               setCount({ amount: { usd: '', khr: '' }, note: '', tried: false })
               return
          }
          if (countsDrawer && count && counted) {
               if (countMissing.usd || countMissing.khr) {
                    setCount({ ...count, tried: true })
                    return
               }
               if (counted.usd === null || counted.khr === null) {
                    toast.error(m.errors.amountInvalid)
                    return
               }
               if (differs && !count.note.trim()) {
                    toast.error(m.errors.noteRequired)
                    return
               }
          }
          const saved = await tap(
               {
                    kind: 'clockOut',
                    drawer:
                         countsDrawer && count && counted
                              ? {
                                     countedUsd: counted.usd ?? 0,
                                     countedKhr: Math.round(counted.khr ?? 0),
                                     note: count.note.trim(),
                                }
                              : null,
               },
               offline.clockedOut,
          )
          if (saved) clearCount()
     }

     const statusLine = !state.onShift
          ? copy.off
          : state.onBreak
            ? interpolate(copy.onBreak, { time: state.breakSince ? time(state.breakSince) : '—' })
            : interpolate(copy.on, { time: state.since ? time(state.since) : '—' })
     const breaksLeft = state.breaks < state.maxBreaks

     return (
          <section data-testid="offline-shift" className="max-w-xl space-y-4">
               <div className="rounded-2xl border border-line bg-white p-4">
                    <h2 className="text-lg font-bold text-ink">
                         {interpolate(copy.hello, { name: shift.name })}
                    </h2>
                    <p data-testid="offline-shift-status" className="text-sm text-ink-2">
                         {statusLine}
                    </p>
                    {drawer && shift.takesCash && (
                         <p className="mt-1 text-sm text-ink-2">
                              {interpolate(offline.expected, {
                                   amount: cashPair(drawer.usd, drawer.khr),
                              })}
                         </p>
                    )}
               </div>
               <Note>{offline.savedNote}</Note>

               {!state.onShift && (
                    <div className="space-y-4 rounded-2xl border border-line bg-white p-4">
                         {needsDrawer && (
                              <>
                                   <h3 className="font-semibold text-ink">{copy.clockInTitle}</h3>
                                   {start.tried && (startMissing.usd || startMissing.khr) && (
                                        <FormAlert message={copy.requiredAlert} />
                                   )}
                                   {mode === 'carry' && carry ? (
                                        <p className="flex items-start gap-2 text-sm text-ink">
                                             <History
                                                  aria-hidden
                                                  className="mt-0.5 size-4 shrink-0 text-brand-700"
                                             />
                                             <span>
                                                  <span className="block font-semibold">
                                                       {interpolate(copy.carryLine, {
                                                            name: carry.by,
                                                            amount: cashPair(
                                                                 carry.left.usd,
                                                                 carry.left.khr,
                                                            ),
                                                       })}
                                                  </span>
                                                  <span className="text-ink-2">
                                                       {copy.carryHint}
                                                  </span>
                                             </span>
                                        </p>
                                   ) : (
                                        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                                             <Wallet
                                                  aria-hidden
                                                  className="size-4 text-brand-700"
                                             />
                                             {copy.newDrawer}
                                        </p>
                                   )}
                                   <div
                                        className={cn(
                                             'grid gap-4',
                                             startShown.usd && startShown.khr && 'sm:grid-cols-2',
                                        )}
                                   >
                                        {startShown.usd && (
                                             <AmountBox
                                                  id="offline-start-usd"
                                                  label={copy.startUsd}
                                                  value={startAmount.usd}
                                                  onChange={(usd) =>
                                                       setStart({
                                                            ...start,
                                                            mode,
                                                            amount: { ...startAmount, usd },
                                                       })
                                                  }
                                                  decimal
                                                  error={
                                                       start.tried && startMissing.usd
                                                            ? m.errors.amountRequired
                                                            : undefined
                                                  }
                                             />
                                        )}
                                        {startShown.khr && (
                                             <AmountBox
                                                  id="offline-start-khr"
                                                  label={copy.startKhr}
                                                  value={startAmount.khr}
                                                  onChange={(khr) =>
                                                       setStart({
                                                            ...start,
                                                            mode,
                                                            amount: { ...startAmount, khr },
                                                       })
                                                  }
                                                  decimal={false}
                                                  error={
                                                       start.tried && startMissing.khr
                                                            ? m.errors.amountRequired
                                                            : undefined
                                                  }
                                             />
                                        )}
                                   </div>
                                   <CountByNotes
                                        currencies={[
                                             ...(startShown.usd ? (['USD'] as const) : []),
                                             ...(startShown.khr ? (['KHR'] as const) : []),
                                        ]}
                                        onTotal={(currency, text) =>
                                             setStart({
                                                  ...start,
                                                  mode,
                                                  amount: {
                                                       ...startAmount,
                                                       [currency === 'USD' ? 'usd' : 'khr']: text,
                                                  },
                                             })
                                        }
                                   />
                                   {(carryDiff.usd !== 0 || carryDiff.khr !== 0) && (
                                        <Note>
                                             {interpolate(copy.carryDiff, {
                                                  amount: [
                                                       carryDiff.usd !== 0
                                                            ? signedMoney(carryDiff.usd)
                                                            : '',
                                                       carryDiff.khr !== 0
                                                            ? signedMoney(carryDiff.khr, 'KHR')
                                                            : '',
                                                  ]
                                                       .filter(Boolean)
                                                       .join(' · '),
                                             })}
                                        </Note>
                                   )}
                                   {carry && (
                                        <button
                                             type="button"
                                             onClick={() =>
                                                  pickMode(mode === 'carry' ? 'new' : 'carry')
                                             }
                                             className="text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
                                        >
                                             {mode === 'carry' ? copy.startNew : copy.fromLast}
                                        </button>
                                   )}
                              </>
                         )}
                         <button
                              type="button"
                              disabled={busy}
                              onClick={() => void clockIn()}
                              className={cn(PRIMARY, 'w-full')}
                         >
                              <LogIn aria-hidden className="size-5" />
                              {copy.clockIn}
                         </button>
                    </div>
               )}

               {state.onShift && !counting && (
                    <div className="grid gap-2 sm:grid-cols-2">
                         <button
                              type="button"
                              disabled={busy || (!state.onBreak && !breaksLeft)}
                              onClick={() =>
                                   void tap(
                                        { kind: 'break', on: !state.onBreak },
                                        state.onBreak ? offline.breakEnded : offline.breakStarted,
                                   )
                              }
                              className={SECONDARY}
                         >
                              <Coffee aria-hidden className="size-5" />
                              {state.onBreak ? copy.endBreak : copy.startBreak}
                         </button>
                         <button
                              type="button"
                              disabled={busy}
                              onClick={() => void clockOut()}
                              className={PRIMARY}
                         >
                              <LogOut aria-hidden className="size-5" />
                              {copy.clockOut}
                         </button>
                         {!state.onBreak && !breaksLeft && (
                              <p className="text-sm text-ink-2 sm:col-span-2">
                                   {offline.noBreaksLeft}
                              </p>
                         )}
                    </div>
               )}

               {state.onShift && counting && count && drawer && (
                    <div
                         data-testid="offline-count"
                         className="space-y-4 rounded-2xl border border-line bg-white p-4"
                    >
                         <div>
                              <h3 className="font-semibold text-ink">{offline.countTitle}</h3>
                              <p className="text-sm text-ink-2">{offline.countBody}</p>
                         </div>
                         {count.tried && (countMissing.usd || countMissing.khr) && (
                              <FormAlert message={copy.requiredAlert} />
                         )}
                         <div
                              className={cn(
                                   'grid gap-4',
                                   countShown.usd && countShown.khr && 'sm:grid-cols-2',
                              )}
                         >
                              {countShown.usd && (
                                   <div className="space-y-1">
                                        <AmountBox
                                             id="offline-count-usd"
                                             label={offline.countedUsd}
                                             value={count.amount.usd}
                                             onChange={(usd) =>
                                                  setCount({
                                                       ...count,
                                                       amount: { ...count.amount, usd },
                                                  })
                                             }
                                             decimal
                                             error={
                                                  count.tried && countMissing.usd
                                                       ? m.errors.amountRequired
                                                       : undefined
                                             }
                                        />
                                        <p className="text-xs text-ink-2">
                                             {interpolate(offline.expected, {
                                                  amount: money(drawer.usd),
                                             })}
                                        </p>
                                   </div>
                              )}
                              {countShown.khr && (
                                   <div className="space-y-1">
                                        <AmountBox
                                             id="offline-count-khr"
                                             label={offline.countedKhr}
                                             value={count.amount.khr}
                                             onChange={(khr) =>
                                                  setCount({
                                                       ...count,
                                                       amount: { ...count.amount, khr },
                                                  })
                                             }
                                             decimal={false}
                                             error={
                                                  count.tried && countMissing.khr
                                                       ? m.errors.amountRequired
                                                       : undefined
                                             }
                                        />
                                        <p className="text-xs text-ink-2">
                                             {interpolate(offline.expected, {
                                                  amount: money(drawer.khr, 'KHR'),
                                             })}
                                        </p>
                                   </div>
                              )}
                         </div>
                         <CountByNotes
                              currencies={[
                                   ...(countShown.usd ? (['USD'] as const) : []),
                                   ...(countShown.khr ? (['KHR'] as const) : []),
                              ]}
                              onTotal={(currency, text) =>
                                   setCount({
                                        ...count,
                                        amount: {
                                             ...count.amount,
                                             [currency === 'USD' ? 'usd' : 'khr']: text,
                                        },
                                   })
                              }
                         />
                         {differs && !countMissing.usd && !countMissing.khr && (
                              <>
                                   <Note>
                                        {interpolate(offline.difference, {
                                             amount: [
                                                  difference.usd !== 0
                                                       ? signedMoney(difference.usd)
                                                       : '',
                                                  difference.khr !== 0
                                                       ? signedMoney(difference.khr, 'KHR')
                                                       : '',
                                             ]
                                                  .filter(Boolean)
                                                  .join(' · '),
                                        })}
                                   </Note>
                                   <Field id="offline-count-note" label={copy.note} required>
                                        <textarea
                                             id="offline-count-note"
                                             rows={2}
                                             maxLength={200}
                                             value={count.note}
                                             onChange={(e) =>
                                                  setCount({ ...count, note: e.target.value })
                                             }
                                             className={cn(inputClass, 'h-auto py-2.5')}
                                        />
                                   </Field>
                              </>
                         )}
                         <div className="grid gap-2 sm:grid-cols-2">
                              <button type="button" onClick={clearCount} className={SECONDARY}>
                                   {common.actions.cancel}
                              </button>
                              <button
                                   type="button"
                                   disabled={busy}
                                   onClick={() => void clockOut()}
                                   className={PRIMARY}
                              >
                                   <LogOut aria-hidden className="size-5" />
                                   {offline.closeAndOut}
                              </button>
                         </div>
                    </div>
               )}
          </section>
     )
}
