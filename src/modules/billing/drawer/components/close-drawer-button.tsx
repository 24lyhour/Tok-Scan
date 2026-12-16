'use client'

import { ArrowRightLeft, Banknote, Keyboard, Lock, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { type DrawerCurrencies, shownCurrencies } from '@/modules/tenancy/rules'
import { Field, inputClass } from '@/shared/components/form'
import { type ModalForm, TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'
import { cn } from '@/shared/lib/utils'

import { DRAWER_LIMITS } from '../../collections/cash-drawers/constants'
import type { CashCurrency } from '../../collections/cash-movements/constants'
import { cashDifference, differenceKind } from '../../logic/drawer'
import {
     emptyNoteCount,
     NOTES,
     type NoteCount,
     noteCountTouched,
     noteTotal,
} from '../../logic/note-count'
import {
     CLOSE_DRAWER_FIELDS,
     closeDrawerSchema,
     CONTINUE_DRAWER_FIELDS,
     continueDrawerSchema,
     type DrawerCountField,
     requiredAmounts,
     validateDrawer,
} from '../../validation/drawer.schema'
import type { BillingErrorCode } from '../../validation/errors'
import { closeCashDrawer, continueCashDrawer } from '../actions'
import { cashPair, DIFFERENCE_TONE, money, PRIMARY, SECONDARY, signedMoney } from './drawer-ui'
import { RequiredAlert } from './required-alert'

/**
 * "Close drawer": count the dollars and the Riel. Each is checked against what that currency
 * should be (decision 2026-12-03: never mixed at the rate) and shows live — Even, Over or Short,
 * e.g. "Dollars short −$1.00 · Riel even". A difference in either needs a note. The count is done
 * by hand — by notes (the total adds itself up) or by typing the totals — never filled in.
 * `handoverFrom` (decided 2026-12-04): "Continue {name}'s drawer" — the same count closes that
 * person's drawer and opens the signed-in person's with the counted cash. Only the branch's drawer
 * currencies show (decided 2026-12-16) — and one switched off that the drawer still holds — each
 * count to be typed, even 0.
 */
export function CloseDrawerButton({
     drawerId,
     expected,
     float,
     handoverFrom,
     currencies,
}: {
     drawerId: number
     /** What should be in it: dollars, Riel */
     expected: { usd: number; khr: number }
     /** The cash it started with: what stays for the next shift unless changed */
     float?: { usd: number; khr: number }
     /** Whose drawer this person goes on with (a handover), instead of closing their own */
     handoverFrom?: string
     /** The currencies this branch's drawer counts (Settings → Shifts & accounting) */
     currencies: DrawerCurrencies
}) {
     const { m } = useTranslations('billing')
     const copy = m.drawer
     const handover = handoverFrom !== undefined
     const shown = shownCurrencies(currencies, expected)
     const name = { name: handoverFrom ?? '' }
     return (
          <TokScanFormModal<DrawerCountField, BillingErrorCode>
               title={handover ? interpolate(copy.continueTitle, name) : copy.closeTitle}
               description={handover ? copy.continueBody : copy.closeBody}
               placement="center"
               size="lg"
               trigger={
                    handover ? (
                         <Button className={SECONDARY}>
                              <ArrowRightLeft aria-hidden className="size-4" />
                              {interpolate(copy.continue, name)}
                         </Button>
                    ) : (
                         <Button className={PRIMARY}>
                              <Lock aria-hidden className="size-4" />
                              {copy.close}
                         </Button>
                    )
               }
               action={handover ? continueCashDrawer : closeCashDrawer}
               validate={(data) =>
                    validateDrawer(
                         handover ? continueDrawerSchema : closeDrawerSchema,
                         formValues(data),
                         requiredAmounts(handover ? 'continue' : 'close', shown),
                    )
               }
               fields={handover ? CONTINUE_DRAWER_FIELDS : CLOSE_DRAWER_FIELDS}
               submitLabel={handover ? copy.continueSubmit : copy.close}
               pendingLabel={handover ? copy.continuing : copy.closing}
               successMessage={handover ? copy.continuedToast : copy.closedToast}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <CountFields
                         form={form}
                         drawerId={drawerId}
                         expected={expected}
                         float={float ?? { usd: 0, khr: 0 }}
                         handover={handover}
                         shown={shown}
                    />
               )}
          </TokScanFormModal>
     )
}

const amountOf = (text: string) => {
     const n = Number(text.replace(/,/g, ''))
     return Number.isFinite(n) && n >= 0 ? n : 0
}

/** 'USD' → 'Usd': the end of a field name (countedUsd, leftKhr, addUsd) */
const cap = (currency: CashCurrency) => (currency === 'USD' ? 'Usd' : 'Khr')

/** "8900.30" / "110400": a total as the count field's text */
const countText = (v: number, currency: CashCurrency) =>
     currency === 'USD' ? v.toFixed(2) : String(Math.round(v))

/** Count notes (the total adds itself up) or type the totals straight in */
type Mode = 'notes' | 'totals'

/**
 * The count, inside the open modal. Closing one's own drawer it starts empty: the cash is counted
 * by hand, never filled in from what the drawer should hold (decision 2026-12-04). Count notes by
 * default. A handover starts filled in with what it should hold (decided 2026-12-04: the next
 * cashier only fixes what differs) and can add cash on top.
 */
function CountFields({
     form,
     drawerId,
     expected,
     float,
     handover,
     shown,
}: {
     form: ModalForm<DrawerCountField, BillingErrorCode>
     drawerId: number
     expected: { usd: number; khr: number }
     float: { usd: number; khr: number }
     handover: boolean
     shown: DrawerCurrencies
}) {
     const copy = useTranslations('billing').m.drawer
     // The currencies counted here; one not shown is sent as 0 (the drawer holds none of it)
     const counted = (['USD', 'KHR'] as const).filter((c) => (c === 'USD' ? shown.usd : shown.khr))
     const hidden = (['USD', 'KHR'] as const).filter((c) => !counted.includes(c))
     const both = counted.length === 2
     const [mode, setMode] = useState<Mode>(handover ? 'totals' : 'notes')
     // Handover: "Add on" opens the cash-to-add fields (closed: nothing added)
     const [addOn, setAddOn] = useState(false)
     // Typed totals, and the note counts — each kept when switching between them
     const [typed, setTyped] = useState<Record<CashCurrency, string>>(
          handover
               ? { USD: countText(expected.usd, 'USD'), KHR: countText(expected.khr, 'KHR') }
               : { USD: '', KHR: '' },
     )
     const [notes, setNotes] = useState<Record<CashCurrency, NoteCount>>({
          USD: emptyNoteCount(),
          KHR: emptyNoteCount(),
     })
     // What goes in the count field: the typed total, or the notes' total once any is typed
     const textOf = (currency: CashCurrency) =>
          mode === 'totals'
               ? typed[currency]
               : noteCountTouched(notes[currency])
                 ? countText(noteTotal(notes[currency], currency), currency)
                 : ''
     const usd = textOf('USD')
     const khr = textOf('KHR')
     const difference = cashDifference(amountOf(usd), expected.usd)
     const differenceKhr = cashDifference(amountOf(khr), expected.khr, 'KHR')
     const counting = usd.trim() !== '' || khr.trim() !== ''
     // Closing (not a handover): what stays for the next shift — the float it started with, by
     // default (decided 2026-12-15), but never more than counted (change given out of the drawer
     // can leave less than the float); the rest is taken out. Once typed, theirs.
     const [leftTyped, setLeftTyped] = useState<Record<CashCurrency, string | null>>({
          USD: null,
          KHR: null,
     })
     const leftOf = (currency: CashCurrency, counted: string, start: number) =>
          leftTyped[currency] ??
          countText(counted.trim() === '' ? start : Math.min(start, amountOf(counted)), currency)
     const left = { USD: leftOf('USD', usd, float.usd), KHR: leftOf('KHR', khr, float.khr) }
     const takenUsd = Math.max(0, amountOf(usd) - amountOf(left.USD))
     const takenKhr = Math.max(0, amountOf(khr) - amountOf(left.KHR))

     const switchTo = (next: Mode) => {
          if (next === mode) return
          // Notes → totals: start from what the notes add up to (then fix it by hand if needed)
          if (next === 'totals') setTyped({ USD: usd, KHR: khr })
          setMode(next)
          form.clearError('countedUsd')
          form.clearError('countedKhr')
     }

     const countField = (currency: CashCurrency) => {
          const name = currency === 'USD' ? 'countedUsd' : 'countedKhr'
          const fromNotes = mode === 'notes'
          return (
               <Field
                    id={form.id(name)}
                    label={currency === 'USD' ? copy.countedUsd : copy.countedKhr}
                    error={form.error(name)}
                    required
               >
                    <input
                         {...form.fieldProps(name)}
                         inputMode={currency === 'USD' ? 'decimal' : 'numeric'}
                         autoComplete="off"
                         required
                         // Counting notes: the total is theirs to read, not to type
                         readOnly={fromNotes}
                         tabIndex={fromNotes ? -1 : undefined}
                         value={currency === 'USD' ? usd : khr}
                         onChange={(e) => {
                              setTyped((t) => ({ ...t, [currency]: e.target.value }))
                              form.clearError(name)
                         }}
                         className={cn(
                              inputClass,
                              'tabular',
                              fromNotes && 'bg-paper font-semibold text-ink',
                         )}
                    />
               </Field>
          )
     }

     return (
          <div className="space-y-4">
               <input type="hidden" name="drawerId" value={drawerId} />
               {hidden.map((currency) => (
                    <span key={currency} hidden>
                         <input type="hidden" name={`counted${cap(currency)}`} value="0" />
                         {!handover && (
                              <input type="hidden" name={`left${cap(currency)}`} value="0" />
                         )}
                         {handover && addOn && (
                              <input type="hidden" name={`add${cap(currency)}`} value="0" />
                         )}
                    </span>
               ))}
               <RequiredAlert form={form} />

               <div
                    role="group"
                    aria-label={copy.countMode}
                    className="flex gap-1 rounded-xl bg-paper p-1"
               >
                    {(['notes', 'totals'] as const).map((m) => (
                         <button
                              key={m}
                              type="button"
                              aria-pressed={mode === m}
                              onClick={() => switchTo(m)}
                              className={cn(
                                   'inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold',
                                   mode === m ? 'bg-white text-ink shadow-sm' : 'text-ink-2',
                              )}
                         >
                              {m === 'notes' ? (
                                   <Banknote aria-hidden className="size-4" />
                              ) : (
                                   <Keyboard aria-hidden className="size-4" />
                              )}
                              {m === 'notes' ? copy.countNotes : copy.typeTotals}
                         </button>
                    ))}
               </div>

               {handover && mode === 'totals' && (
                    <p className="text-sm text-ink-2">{copy.prefilled}</p>
               )}
               {mode === 'notes' ? (
                    <>
                         <p className="text-sm text-ink-2">{copy.notesHint}</p>
                         {counted.map((currency) => (
                              <section
                                   key={currency}
                                   className="space-y-3 rounded-2xl border border-line p-4"
                              >
                                   {countField(currency)}
                                   <NoteGrid
                                        currency={currency}
                                        count={notes[currency]}
                                        onChange={(next) => {
                                             setNotes((n) => ({ ...n, [currency]: next }))
                                             form.clearError(
                                                  currency === 'USD' ? 'countedUsd' : 'countedKhr',
                                             )
                                        }}
                                   />
                              </section>
                         ))}
                    </>
               ) : (
                    // Wide modal: dollars and Riel side by side (one column on phones)
                    <div className={cn('grid gap-4', both && 'sm:grid-cols-2')}>
                         {counted.map((currency) => (
                              <div key={currency}>{countField(currency)}</div>
                         ))}
                    </div>
               )}

               <table aria-label={copy.difference} className="tabular w-full text-sm">
                    <thead>
                         <tr className="text-left text-xs text-ink-3">
                              <th className="py-1 font-medium">
                                   <span className="sr-only">{copy.currency}</span>
                              </th>
                              <th className="py-1 pl-3 text-right align-bottom font-medium">
                                   {copy.expected}
                              </th>
                              <th className="py-1 pl-3 text-right align-bottom font-medium">
                                   {copy.counted}
                              </th>
                              <th className="py-1 pl-3 align-bottom font-medium">
                                   {copy.difference}
                              </th>
                         </tr>
                    </thead>
                    <tbody aria-live="polite">
                         {shown.usd && (
                              <CountRow
                                   currency="USD"
                                   label={copy.dollars}
                                   expected={expected.usd}
                                   counted={amountOf(usd)}
                                   difference={difference}
                              />
                         )}
                         {shown.khr && (
                              <CountRow
                                   currency="KHR"
                                   label={copy.riel}
                                   expected={expected.khr}
                                   counted={amountOf(khr)}
                                   difference={differenceKhr}
                              />
                         )}
                    </tbody>
               </table>
               {!handover && (
                    <section
                         data-testid="drawer-left"
                         className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4"
                    >
                         <div>
                              <h3 className="text-sm font-semibold text-ink">{copy.leftTitle}</h3>
                              <p className="text-xs text-ink-2">{copy.leftHint}</p>
                         </div>
                         <div className={cn('grid gap-4', both && 'sm:grid-cols-2')}>
                              {counted.map((currency) => {
                                   const name = currency === 'USD' ? 'leftUsd' : 'leftKhr'
                                   return (
                                        <Field
                                             key={name}
                                             id={form.id(name)}
                                             label={copy[name]}
                                             error={form.error(name)}
                                             required
                                        >
                                             <input
                                                  {...form.fieldProps(name)}
                                                  inputMode={
                                                       currency === 'USD' ? 'decimal' : 'numeric'
                                                  }
                                                  autoComplete="off"
                                                  required
                                                  value={left[currency]}
                                                  onChange={(e) => {
                                                       setLeftTyped((l) => ({
                                                            ...l,
                                                            [currency]: e.target.value,
                                                       }))
                                                       form.clearError(name)
                                                  }}
                                                  className={cn(inputClass, 'tabular bg-white')}
                                             />
                                        </Field>
                                   )
                              })}
                         </div>
                         {counting && (
                              <p aria-live="polite" className="text-sm font-semibold text-ink">
                                   {interpolate(copy.takenOut, {
                                        amount: cashPair(takenUsd, takenKhr),
                                   })}
                              </p>
                         )}
                    </section>
               )}
               {handover && !addOn && (
                    <>
                         <input type="hidden" name="addUsd" value="0" />
                         <input type="hidden" name="addKhr" value="0" />
                         <button
                              type="button"
                              onClick={() => setAddOn(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-brand-500 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50"
                         >
                              <Plus aria-hidden className="size-4" />
                              {copy.addOn}
                         </button>
                    </>
               )}
               {handover && addOn && (
                    <section className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4">
                         <div className="flex items-start gap-2">
                              <div className="min-w-0 flex-1">
                                   <h3 className="text-sm font-semibold text-ink">
                                        {copy.addTitle}
                                   </h3>
                                   <p className="text-xs text-ink-2">{copy.addHint}</p>
                              </div>
                              <button
                                   type="button"
                                   onClick={() => {
                                        setAddOn(false)
                                        form.clearError('addUsd')
                                        form.clearError('addKhr')
                                   }}
                                   aria-label={copy.addRemove}
                                   className="flex size-8 items-center justify-center rounded-lg text-ink-2 hover:bg-white hover:text-ink"
                              >
                                   <X aria-hidden className="size-4" />
                              </button>
                         </div>
                         <div className={cn('grid gap-4', both && 'sm:grid-cols-2')}>
                              {counted
                                   .map((currency) => `add${cap(currency)}` as const)
                                   .map((name) => (
                                        <Field
                                             key={name}
                                             id={form.id(name)}
                                             label={copy[name]}
                                             error={form.error(name)}
                                        >
                                             <input
                                                  {...form.fieldProps(name)}
                                                  inputMode={
                                                       name === 'addUsd' ? 'decimal' : 'numeric'
                                                  }
                                                  autoComplete="off"
                                                  placeholder="0"
                                                  onChange={() => form.clearError(name)}
                                                  className={cn(inputClass, 'tabular bg-white')}
                                             />
                                        </Field>
                                   ))}
                         </div>
                    </section>
               )}
               <Field
                    id={form.id('note')}
                    label={copy.note}
                    error={form.error('note')}
                    required={counting && (difference !== 0 || differenceKhr !== 0)}
               >
                    <textarea
                         {...form.fieldProps('note')}
                         rows={2}
                         maxLength={DRAWER_LIMITS.note}
                         placeholder={copy.notePlaceholder}
                         onChange={() => form.clearError('note')}
                         className={cn(inputClass, 'h-auto py-2.5')}
                    />
               </Field>
          </div>
     )
}

/** One currency's notes: "$100 × [ ]" for each, then Other (coins, a rare note) */
function NoteGrid({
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

/** One currency: expected, counted, then Even / Over / Short with the difference */
function CountRow({
     currency,
     label,
     expected,
     counted,
     difference,
}: {
     currency: CashCurrency
     label: string
     expected: number
     counted: number
     difference: number
}) {
     const copy = useTranslations('billing').m.drawer
     const kind = differenceKind(difference)
     return (
          <tr className="border-t border-line">
               <th scope="row" className="py-2 text-left font-medium text-ink">
                    {label}
               </th>
               <td className="py-2 pl-3 text-right whitespace-nowrap text-ink-2">
                    {money(expected, currency)}
               </td>
               <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">
                    {money(counted, currency)}
               </td>
               <td className="py-2 pl-3">
                    <span
                         className={cn(
                              'inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                              DIFFERENCE_TONE[kind],
                         )}
                    >
                         {copy.diff[kind]}
                         {difference !== 0 && ` ${signedMoney(difference, currency)}`}
                    </span>
               </td>
          </tr>
     )
}
