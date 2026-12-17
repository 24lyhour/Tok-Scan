'use client'

import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { shownCurrencies } from '@/modules/tenancy/rules'
import { Field, inputClass } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { Note } from '@/shared/components/ui/note'
import { formatTime, interpolate } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'

import { MOVEMENT_LIMITS } from '../../collections/cash-movements/constants'
import {
     cashPair,
     isBlankAmount,
     money,
     PRIMARY,
     typedAmount,
} from '../../drawer/components/drawer-ui'
import type { OfflineCash, OfflineCashMove } from '../../logic/offline-sale'

type Draft = { kind: 'in' | 'out'; currency: 'USD' | 'KHR'; amount: string; reason: string }

const EMPTY: Draft = { kind: 'in', currency: 'USD', amount: '', reason: '' }
const DRAFT_KEY = 'tok-scan-offline-move'

/**
 * Cash drawer tab of the offline register (decided 2026-12-17): the cash the drawer should hold
 * now, Pay in / Pay out with no internet (in dollars or Riel, with the reason — never more out
 * than it holds), and the ones waiting to be sent. Typed values are kept till saved.
 */
export function OfflineDrawer({
     drawer,
     currencies,
     moves,
     onMove,
}: {
     /** The cash it should hold now (null: closed) */
     drawer: OfflineCash | null
     currencies: { usd: boolean; khr: boolean }
     moves: readonly OfflineCashMove[]
     onMove: (
          move: Pick<OfflineCashMove, 'kind' | 'currency' | 'amount' | 'reason'>,
     ) => Promise<boolean>
}) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline.drawer
     const [draft, setDraft, clearDraft] = usePersistedState<Draft>(DRAFT_KEY, EMPTY)
     const [tried, setTried] = useState(false)
     const [busy, setBusy] = useState(false)
     const time = (iso: string) => formatTime(clockAtRestaurant(new Date(iso)).time, locale)

     if (!drawer) return <Note className="max-w-xl">{copy.closed}</Note>

     const shown = shownCurrencies(currencies, drawer)
     const currency = shown[draft.currency === 'USD' ? 'usd' : 'khr']
          ? draft.currency
          : shown.usd
            ? 'USD'
            : 'KHR'
     const amount = typedAmount(draft.amount)
     const held = currency === 'USD' ? drawer.usd : drawer.khr
     const tooMuch = draft.kind === 'out' && amount !== null && amount > held + 1e-9
     const amountError = tried
          ? isBlankAmount(draft.amount) || amount === null || amount <= 0
               ? m.errors.amountInvalid
               : tooMuch
                 ? m.errors.notEnoughCash
                 : undefined
          : undefined
     const reasonError = tried && !draft.reason.trim() ? m.errors.required : undefined

     const save = async () => {
          setTried(true)
          if (amount === null || amount <= 0 || tooMuch || !draft.reason.trim()) return
          setBusy(true)
          const saved = await onMove({
               kind: draft.kind,
               currency,
               amount: currency === 'KHR' ? Math.round(amount) : Math.round(amount * 100) / 100,
               reason: draft.reason.trim(),
          })
          setBusy(false)
          if (!saved) return
          toast.success(draft.kind === 'in' ? copy.savedIn : copy.savedOut)
          clearDraft()
          setTried(false)
     }

     return (
          <section data-testid="offline-drawer" className="max-w-xl space-y-4">
               <div className="rounded-2xl border border-line bg-white p-4">
                    <h2 className="text-sm font-semibold text-ink-2">{copy.expected}</h2>
                    <p
                         data-testid="offline-drawer-expected"
                         className="tabular text-2xl font-bold text-ink"
                    >
                         {cashPair(drawer.usd, drawer.khr)}
                    </p>
               </div>

               <div className="space-y-4 rounded-2xl border border-line bg-white p-4">
                    <div
                         role="radiogroup"
                         aria-label={copy.title}
                         className="grid grid-cols-2 gap-2"
                    >
                         {(['in', 'out'] as const).map((kind) => {
                              const Icon = kind === 'in' ? ArrowDownLeft : ArrowUpRight
                              return (
                                   <button
                                        key={kind}
                                        type="button"
                                        role="radio"
                                        aria-checked={draft.kind === kind}
                                        onClick={() => setDraft({ ...draft, kind })}
                                        className={cn(
                                             'inline-flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold',
                                             draft.kind === kind
                                                  ? 'border-brand-700 bg-brand-50 text-brand-700'
                                                  : 'border-line text-ink hover:bg-paper',
                                        )}
                                   >
                                        <Icon aria-hidden className="size-4" />
                                        {kind === 'in' ? copy.payIn : copy.payOut}
                                   </button>
                              )
                         })}
                    </div>
                    {shown.usd && shown.khr && (
                         <div
                              role="radiogroup"
                              aria-label={copy.currency}
                              className="inline-flex gap-1 rounded-xl border border-line p-1"
                         >
                              {(['USD', 'KHR'] as const).map((c) => (
                                   <button
                                        key={c}
                                        type="button"
                                        role="radio"
                                        aria-checked={currency === c}
                                        onClick={() => setDraft({ ...draft, currency: c })}
                                        className={cn(
                                             'h-9 rounded-lg px-4 text-sm font-semibold',
                                             currency === c
                                                  ? 'bg-ink text-paper'
                                                  : 'text-ink hover:bg-paper',
                                        )}
                                   >
                                        {c === 'USD' ? copy.usd : copy.khr}
                                   </button>
                              ))}
                         </div>
                    )}
                    <Field
                         id="offline-move-amount"
                         label={copy.amount}
                         required
                         error={amountError}
                    >
                         <input
                              id="offline-move-amount"
                              inputMode={currency === 'USD' ? 'decimal' : 'numeric'}
                              autoComplete="off"
                              required
                              aria-invalid={amountError ? true : undefined}
                              value={draft.amount}
                              onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
                              className={cn(inputClass, 'tabular')}
                         />
                    </Field>
                    {draft.kind === 'out' && (
                         <p className="-mt-2 text-xs text-ink-2">
                              {interpolate(copy.held, { amount: money(held, currency) })}
                         </p>
                    )}
                    <Field
                         id="offline-move-reason"
                         label={copy.reason}
                         required
                         error={reasonError}
                    >
                         <input
                              id="offline-move-reason"
                              autoComplete="off"
                              required
                              maxLength={MOVEMENT_LIMITS.reason}
                              aria-invalid={reasonError ? true : undefined}
                              value={draft.reason}
                              onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
                              className={inputClass}
                         />
                    </Field>
                    <button
                         type="button"
                         disabled={busy}
                         onClick={() => void save()}
                         className={cn(PRIMARY, 'w-full')}
                    >
                         {draft.kind === 'in' ? copy.saveIn : copy.saveOut}
                    </button>
               </div>

               {moves.length > 0 && (
                    <ul className="space-y-2">
                         {moves.map((mv) => (
                              <li
                                   key={mv.id}
                                   className="flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-sm"
                              >
                                   <span className="min-w-0 flex-1">
                                        <span className="block font-semibold text-ink">
                                             {mv.reason}
                                        </span>
                                        <span className="text-ink-2">
                                             {time(mv.at)} ·{' '}
                                             {mv.kind === 'in' ? copy.payIn : copy.payOut}
                                        </span>
                                   </span>
                                   <span
                                        className={cn(
                                             'tabular font-semibold',
                                             mv.kind === 'in' ? 'text-brand-700' : 'text-error',
                                        )}
                                   >
                                        {mv.kind === 'in' ? '+' : '−'}
                                        {money(mv.amount, mv.currency)}
                                   </span>
                              </li>
                         ))}
                    </ul>
               )}
          </section>
     )
}
