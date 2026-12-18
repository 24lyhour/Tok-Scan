'use client'

import { Banknote } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { formatMoney, interpolate } from '@/shared/i18n/format'

import type { CashCurrency } from '../../collections/cash-movements/constants'
import {
     emptyNoteCount,
     NOTES,
     type NoteCount,
     noteCountTouched,
     noteTotal,
} from '../../logic/note-count'

/** One currency's notes: "$100 × [ ]" for each, then Other (coins, a rare note) */
export function NoteGrid({
     currency,
     count,
     onChange,
}: {
     currency: CashCurrency
     count: NoteCount
     onChange: (next: NoteCount) => void
}) {
     const copy = useTranslations('billing').m.drawer
     const cell =
          'flex h-11 items-center gap-2 rounded-xl border border-line bg-white pr-1 pl-3 focus-within:border-brand-500'
     const box =
          'tabular h-9 w-full min-w-0 rounded-lg bg-paper px-2 text-right text-sm text-ink outline-none'
     return (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
               {NOTES[currency].map((note) => {
                    const name = formatMoney(note, currency)
                    return (
                         <label key={note} className={cell}>
                              <span className="tabular shrink-0 text-sm font-semibold text-ink">
                                   {name}
                              </span>
                              <span aria-hidden className="text-ink-3">
                                   ×
                              </span>
                              <input
                                   inputMode="numeric"
                                   autoComplete="off"
                                   placeholder="0"
                                   aria-label={interpolate(copy.noteQuantity, { note: name })}
                                   value={count.notes[note] ?? ''}
                                   onChange={(e) =>
                                        onChange({
                                             ...count,
                                             // Digits only: a count of notes is whole
                                             notes: {
                                                  ...count.notes,
                                                  [note]: e.target.value.replace(/\D/g, ''),
                                             },
                                        })
                                   }
                                   className={box}
                              />
                         </label>
                    )
               })}
               <label className={cell}>
                    <span className="shrink-0 text-sm text-ink-2">{copy.notesOther}</span>
                    <input
                         inputMode={currency === 'USD' ? 'decimal' : 'numeric'}
                         autoComplete="off"
                         placeholder="0"
                         value={count.other}
                         onChange={(e) => onChange({ ...count, other: e.target.value })}
                         className={box}
                    />
               </label>
          </div>
     )
}

/**
 * "Count notes" under the cash amount boxes (decided 2026-12-18: opening a drawer, Clock in, the
 * offline count): one button; tapped, each currency's notes show, and what they add up to goes
 * into its box — still typed by hand after if needed. Nothing typed: the box is left as it was.
 */
export function CountByNotes({
     currencies,
     onTotal,
}: {
     /** The currencies counted (their boxes shown) */
     currencies: readonly CashCurrency[]
     /** A currency's notes total as its box's text: "120.00" / "40000"; '' when all are cleared */
     onTotal: (currency: CashCurrency, text: string) => void
}) {
     const copy = useTranslations('billing').m.drawer
     const [counts, setCounts] = useState<Partial<Record<CashCurrency, NoteCount>> | null>(null)
     if (!counts) {
          return (
               <button
                    type="button"
                    onClick={() => setCounts({})}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand-700 hover:bg-paper"
               >
                    <Banknote aria-hidden className="size-4" />
                    {copy.countNotes}
               </button>
          )
     }
     return (
          <div className="space-y-3">
               {currencies.map((currency) => (
                    <section key={currency} className="space-y-2">
                         {currencies.length > 1 && (
                              <h4 className="text-xs font-semibold tracking-wide text-ink-2">
                                   {currency}
                              </h4>
                         )}
                         <NoteGrid
                              currency={currency}
                              count={counts[currency] ?? emptyNoteCount()}
                              onChange={(next) => {
                                   setCounts((c) => ({ ...c, [currency]: next }))
                                   const total = noteTotal(next, currency)
                                   onTotal(
                                        currency,
                                        !noteCountTouched(next)
                                             ? ''
                                             : currency === 'USD'
                                               ? total.toFixed(2)
                                               : String(Math.round(total)),
                                   )
                              }}
                         />
                    </section>
               ))}
          </div>
     )
}
