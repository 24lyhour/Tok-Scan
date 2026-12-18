'use client'

import { ArrowRightLeft, History, LogIn, Plus, Wallet, X } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { CountByNotes } from '@/modules/billing/client'
import { type DrawerCurrencies, shownCurrencies } from '@/modules/tenancy/rules'
import { Field, FormAlert, inputClass } from '@/shared/components/form'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { Note } from '@/shared/components/ui/note'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { clockInAction } from '../actions'

type Cash = { usd: number; khr: number }
/** What the last shift left in the drawer (null: nothing to go on from) */
export type CarryOver = { id: number; by: string; left: Cash } | null
/** A drawer someone left open at the branch, and what it should hold */
export type OpenDrawerLeft = { id: number; by: string; expected: Cash }
/** Clock in opens their drawer too: how it can start, and the currencies the branch's drawer counts */
export type DrawerStart = {
     carry: CarryOver
     open: OpenDrawerLeft[]
     currencies: DrawerCurrencies
}

/** One way to start: go on with an open drawer, from the last shift's cash, or new */
type Option = {
     key: string
     kind: 'handover' | 'carry' | 'new'
     id: number | null
     by: string
     cash: Cash
}

const pair = (c: Cash) =>
     [
          c.usd || !c.khr ? formatMoney(c.usd, 'USD', { cents: true }) : '',
          c.khr ? formatMoney(c.khr, 'KHR') : '',
     ]
          .filter(Boolean)
          .join(' + ')

const isBlank = (text: string) => text.replace(/,/g, '').trim() === ''

/** "12.50" → 12.5; '' → 0; not a number → null */
const amountOf = (text: string) => {
     const t = text.replace(/,/g, '').trim()
     if (t === '') return 0
     const n = Number(t)
     return Number.isFinite(n) && n >= 0 ? n : null
}

const signed = (v: number, currency: 'USD' | 'KHR') => {
     const text = formatMoney(Math.abs(v), currency, { cents: currency === 'USD' })
     return v > 0 ? `+${text}` : `−${text}`
}

/** Going on from cash: filled in to be counted; a new drawer: empty, to be typed (even 0) */
const startText = (c: Cash | null) => ({
     usd: c ? c.usd.toFixed(2) : '',
     khr: c ? String(Math.round(c.khr)) : '',
})

/**
 * "Clock in" for staff who take cash (decided 2026-12-15): never automatic — they tap it, and their
 * cash drawer opens with the shift. The ways to start, first one picked:
 * - a drawer someone left open ("Vanna's drawer is still open — $120 expected"): counted (filled
 *   in with what it should hold), it closes with that count and theirs opens with the cash — a
 *   handover, so the same cash is never in two drawers; a different count needs a note;
 * - the cash the last shift left in a closed drawer (counted, a difference shows);
 * - a new drawer with the starting cash typed.
 * Going on from someone's cash, "Add on" puts more in on top. Only the branch's drawer currencies
 * show (decided 2026-12-16), each to be typed — an empty one is refused, even 0 is typed.
 */
export function ClockInWithDrawer({ start, className }: { start: DrawerStart; className: string }) {
     const { m } = useTranslations('staff')
     const common = useTranslations('common').m
     const copy = m.myShift
     const [pending, startTransition] = useTransition()
     const options: Option[] = [
          ...start.open.map((d) => ({
               key: `open-${d.id}`,
               kind: 'handover' as const,
               id: d.id,
               by: d.by,
               cash: d.expected,
          })),
          ...(start.carry
               ? [
                      {
                           key: 'carry',
                           kind: 'carry' as const,
                           id: start.carry.id,
                           by: start.carry.by,
                           cash: start.carry.left,
                      },
                 ]
               : []),
          { key: 'new', kind: 'new', id: null, by: '', cash: { usd: 0, khr: 0 } },
     ]
     const fresh = (o: Option) => ({
          key: o.key,
          amount: startText(o.kind === 'new' ? null : o.cash),
          addOn: false,
          added: { usd: '', khr: '' },
          note: '',
          /** Clock in tapped with an amount left empty: the empty ones say so */
          tried: false,
     })
     const [form, setForm] = useState(() => fresh(options[0]))
     const option = options.find((o) => o.key === form.key) ?? options[0]
     // The picked way is gone (another device took that drawer): start over with the first one
     const f = form.key === option.key ? form : fresh(option)
     const patch = (changes: Partial<typeof f>) => setForm({ ...f, ...changes })
     const { amount, addOn, added, note, tried } = f
     const goesOn = option.kind !== 'new'
     // A currency switched off still shows when the cash gone on from holds some of it
     const shown = shownCurrencies(start.currencies, option.cash)
     const both = shown.usd && shown.khr
     const missing = {
          usd: shown.usd && isBlank(amount.usd),
          khr: shown.khr && isBlank(amount.khr),
     }
     const choose = (next: Option) => setForm(fresh(next))
     const setAmount = (next: (a: typeof amount) => typeof amount) =>
          patch({ amount: next(amount) })
     const setAdded = (next: (a: typeof added) => typeof added) => patch({ added: next(added) })
     const setAddOn = (on: boolean) => patch({ addOn: on, added: { usd: '', khr: '' } })
     const setNote = (text: string) => patch({ note: text })

     const usd = shown.usd ? amountOf(amount.usd) : 0
     const khr = shown.khr ? amountOf(amount.khr) : 0
     const diffUsd = goesOn && usd !== null ? Math.round((usd - option.cash.usd) * 100) / 100 : 0
     const diffKhr = goesOn && khr !== null ? Math.round(khr - option.cash.khr) : 0
     const different = diffUsd !== 0 || diffKhr !== 0
     const needsNote = option.kind === 'handover' && different

     const submit = (close: () => void) => {
          if (missing.usd || missing.khr) {
               patch({ tried: true })
               document.getElementById(missing.usd ? 'clock-in-usd' : 'clock-in-khr')?.focus()
               return
          }
          const addUsd = goesOn && addOn && shown.usd ? amountOf(added.usd) : 0
          const addKhr = goesOn && addOn && shown.khr ? amountOf(added.khr) : 0
          if (usd === null || khr === null || addUsd === null || addKhr === null) {
               toast.error(m.errors.amountInvalid)
               return
          }
          if (needsNote && !note.trim()) {
               toast.error(m.errors.noteRequired)
               return
          }
          startTransition(async () => {
               const result = await clockInAction({
                    start: option.kind,
                    fromDrawerId: option.id,
                    // Not shown: none of it (sent as 0)
                    usd: shown.usd ? usd : 0,
                    khr: shown.khr ? Math.round(khr) : 0,
                    addUsd,
                    addKhr: Math.round(addKhr),
                    note: note.trim(),
               })
               if (result.ok) close()
               else toast.error(m.errors[result.error])
          })
     }

     const box = (
          label: string,
          value: string,
          onChange: (v: string) => void,
          decimal: boolean,
          id: string,
          /** The starting cash: required — after a try, an empty one says so */
          required = false,
     ) => {
          const error = required && tried && isBlank(value) ? m.errors.amountRequired : undefined
          return (
               <Field id={id} label={label} required={required} error={error}>
                    <input
                         id={id}
                         inputMode={decimal ? 'decimal' : 'numeric'}
                         autoComplete="off"
                         // Required: no grey 0 that looks filled in
                         placeholder={required ? undefined : '0'}
                         required={required}
                         aria-invalid={error ? true : undefined}
                         value={value}
                         onChange={(e) => onChange(e.target.value)}
                         className={cn(inputClass, 'tabular')}
                    />
               </Field>
          )
     }

     // Each choice: what to do (bold), then the cash it means (decided 2026-12-18: was confusing)
     const labelOf = (o: Option) => {
          const vars = { name: o.by, amount: pair(o.cash) }
          return o.kind === 'handover'
               ? {
                      title: interpolate(copy.optionHandover, vars),
                      sub: interpolate(copy.optionHandoverSub, vars),
                 }
               : o.kind === 'carry'
                 ? {
                        title: interpolate(copy.optionCarry, vars),
                        sub: interpolate(copy.optionCarrySub, vars),
                   }
                 : { title: copy.optionNew, sub: copy.optionNewSub }
     }
     const iconOf = (o: Option) =>
          o.kind === 'handover' ? ArrowRightLeft : o.kind === 'carry' ? History : Wallet

     return (
          <TokScanConfirmModal
               title={copy.clockInTitle}
               description={options.length > 1 ? copy.pickDrawer : copy.clockInBody}
               size="md"
               trigger={
                    <Button data-testid="clock-in-drawer" data-clock-in className={className}>
                         <LogIn aria-hidden className="size-5" />
                         {copy.clockIn}
                    </Button>
               }
               body={
                    <div className="space-y-4 pt-2">
                         {tried && (missing.usd || missing.khr) ? (
                              <FormAlert message={copy.requiredAlert} />
                         ) : (
                              (missing.usd || missing.khr) && <Note>{copy.requiredAlert}</Note>
                         )}
                         {options.length > 1 && (
                              <div
                                   role="radiogroup"
                                   aria-label={copy.clockInTitle}
                                   className="space-y-2"
                              >
                                   {options.map((o) => {
                                        const Icon = iconOf(o)
                                        const on = o.key === option.key
                                        return (
                                             <button
                                                  key={o.key}
                                                  type="button"
                                                  role="radio"
                                                  aria-checked={on}
                                                  data-option={o.kind}
                                                  onClick={() => choose(o)}
                                                  className={cn(
                                                       'flex w-full items-start gap-3 rounded-2xl border p-3 text-left',
                                                       on
                                                            ? 'border-brand-500 bg-brand-50'
                                                            : 'border-line bg-white hover:bg-paper',
                                                  )}
                                             >
                                                  <Icon
                                                       aria-hidden
                                                       className={cn(
                                                            'mt-0.5 size-5 shrink-0',
                                                            on ? 'text-brand-700' : 'text-ink-3',
                                                       )}
                                                  />
                                                  <span className="min-w-0 text-sm">
                                                       <span className="block font-semibold text-ink">
                                                            {labelOf(o).title}
                                                       </span>
                                                       <span className="block text-ink-2">
                                                            {labelOf(o).sub}
                                                       </span>
                                                  </span>
                                             </button>
                                        )
                                   })}
                              </div>
                         )}
                         {goesOn && (
                              <p data-testid="clock-in-hint" className="text-sm text-ink-2">
                                   {option.kind === 'handover' ? copy.handoverHint : copy.carryHint}
                              </p>
                         )}
                         <div className={cn('grid gap-4', both && 'sm:grid-cols-2')}>
                              {shown.usd &&
                                   box(
                                        copy.startUsd,
                                        amount.usd,
                                        (v) => setAmount((s) => ({ ...s, usd: v })),
                                        true,
                                        'clock-in-usd',
                                        true,
                                   )}
                              {shown.khr &&
                                   box(
                                        copy.startKhr,
                                        amount.khr,
                                        (v) => setAmount((s) => ({ ...s, khr: v })),
                                        false,
                                        'clock-in-khr',
                                        true,
                                   )}
                         </div>
                         <CountByNotes
                              currencies={[
                                   ...(shown.usd ? (['USD'] as const) : []),
                                   ...(shown.khr ? (['KHR'] as const) : []),
                              ]}
                              onTotal={(currency, text) =>
                                   setAmount((s) => ({
                                        ...s,
                                        [currency === 'USD' ? 'usd' : 'khr']: text,
                                   }))
                              }
                         />
                         {different && (
                              <Note>
                                   {interpolate(copy.carryDiff, {
                                        amount: [
                                             diffUsd !== 0 ? signed(diffUsd, 'USD') : '',
                                             diffKhr !== 0 ? signed(diffKhr, 'KHR') : '',
                                        ]
                                             .filter(Boolean)
                                             .join(' · '),
                                   })}
                              </Note>
                         )}
                         {needsNote && (
                              <Field id="clock-in-note" label={copy.note} required={needsNote}>
                                   <textarea
                                        id="clock-in-note"
                                        rows={2}
                                        maxLength={200}
                                        value={note}
                                        onChange={(e) => setNote(e.target.value)}
                                        className={cn(inputClass, 'h-auto py-2.5')}
                                   />
                              </Field>
                         )}
                         {goesOn &&
                              (addOn ? (
                                   <section className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4">
                                        <div className="flex items-center justify-between gap-2">
                                             <h3 className="text-sm font-semibold text-ink">
                                                  {copy.addOn}
                                             </h3>
                                             <button
                                                  type="button"
                                                  onClick={() => {
                                                       setAddOn(false)
                                                  }}
                                                  aria-label={common.actions.cancel}
                                                  className="flex size-8 items-center justify-center rounded-lg text-ink-2 hover:bg-white hover:text-ink"
                                             >
                                                  <X aria-hidden className="size-4" />
                                             </button>
                                        </div>
                                        <div className={cn('grid gap-4', both && 'sm:grid-cols-2')}>
                                             {shown.usd &&
                                                  box(
                                                       copy.addUsd,
                                                       added.usd,
                                                       (v) => setAdded((a) => ({ ...a, usd: v })),
                                                       true,
                                                       'clock-in-add-usd',
                                                  )}
                                             {shown.khr &&
                                                  box(
                                                       copy.addKhr,
                                                       added.khr,
                                                       (v) => setAdded((a) => ({ ...a, khr: v })),
                                                       false,
                                                       'clock-in-add-khr',
                                                  )}
                                        </div>
                                   </section>
                              ) : (
                                   <button
                                        type="button"
                                        onClick={() => setAddOn(true)}
                                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-brand-500 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50"
                                   >
                                        <Plus aria-hidden className="size-4" />
                                        {copy.addOn}
                                   </button>
                              ))}
                    </div>
               }
               actions={(close) => (
                    <>
                         <button
                              type="button"
                              onClick={close}
                              className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {common.actions.cancel}
                         </button>
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => submit(close)}
                              className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                         >
                              {copy.clockIn}
                         </button>
                    </>
               )}
          />
     )
}
