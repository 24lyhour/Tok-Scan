'use client'

import { ArrowRightLeft, History, LogIn, Plus, Wallet, X } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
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
/** Clock in opens their drawer too: how it can start */
export type DrawerStart = { carry: CarryOver; open: OpenDrawerLeft[] }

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

const startText = (c: Cash | null) => ({
     usd: c ? c.usd.toFixed(2) : '0',
     khr: c ? String(Math.round(c.khr)) : '0',
})

/**
 * "Clock in" for staff who take cash (decided 2026-12-15): never automatic — they tap it, and their
 * cash drawer opens with the shift. The ways to start, first one picked:
 * - a drawer someone left open ("Vanna's drawer is still open — $120 expected"): counted (filled
 *   in with what it should hold), it closes with that count and theirs opens with the cash — a
 *   handover, so the same cash is never in two drawers; a different count needs a note;
 * - the cash the last shift left in a closed drawer (counted, a difference shows);
 * - a new drawer with the starting cash typed.
 * Going on from someone's cash, "Add on" puts more in on top.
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
     })
     const [form, setForm] = useState(() => fresh(options[0]))
     const option = options.find((o) => o.key === form.key) ?? options[0]
     // The picked way is gone (another device took that drawer): start over with the first one
     const f = form.key === option.key ? form : fresh(option)
     const patch = (changes: Partial<typeof f>) => setForm({ ...f, ...changes })
     const { amount, addOn, added, note } = f
     const goesOn = option.kind !== 'new'
     const choose = (next: Option) => setForm(fresh(next))
     const setAmount = (next: (a: typeof amount) => typeof amount) =>
          patch({ amount: next(amount) })
     const setAdded = (next: (a: typeof added) => typeof added) => patch({ added: next(added) })
     const setAddOn = (on: boolean) => patch({ addOn: on, added: { usd: '', khr: '' } })
     const setNote = (text: string) => patch({ note: text })

     const usd = amountOf(amount.usd)
     const khr = amountOf(amount.khr)
     const diffUsd = goesOn && usd !== null ? Math.round((usd - option.cash.usd) * 100) / 100 : 0
     const diffKhr = goesOn && khr !== null ? Math.round(khr - option.cash.khr) : 0
     const different = diffUsd !== 0 || diffKhr !== 0
     const needsNote = option.kind === 'handover' && different

     const submit = (close: () => void) => {
          const addUsd = goesOn && addOn ? amountOf(added.usd) : 0
          const addKhr = goesOn && addOn ? amountOf(added.khr) : 0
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
                    usd,
                    khr: Math.round(khr),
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
     ) => (
          <Field id={id} label={label}>
               <input
                    id={id}
                    inputMode={decimal ? 'decimal' : 'numeric'}
                    autoComplete="off"
                    placeholder="0"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className={cn(inputClass, 'tabular')}
               />
          </Field>
     )

     const labelOf = (o: Option) =>
          o.kind === 'handover'
               ? interpolate(copy.openLine, { name: o.by, amount: pair(o.cash) })
               : o.kind === 'carry'
                 ? interpolate(copy.carryLine, { name: o.by, amount: pair(o.cash) })
                 : copy.newDrawer
     const iconOf = (o: Option) =>
          o.kind === 'handover' ? ArrowRightLeft : o.kind === 'carry' ? History : Wallet

     return (
          <TokScanConfirmModal
               title={copy.clockInTitle}
               description={copy.clockInBody}
               size="md"
               trigger={
                    <Button data-testid="clock-in-drawer" className={className}>
                         <LogIn aria-hidden className="size-5" />
                         {copy.clockIn}
                    </Button>
               }
               body={
                    <div className="space-y-4 pt-2">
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
                                                  <span className="min-w-0 text-sm font-semibold text-ink">
                                                       {labelOf(o)}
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
                         <div className="grid gap-4 sm:grid-cols-2">
                              {box(
                                   copy.startUsd,
                                   amount.usd,
                                   (v) => setAmount((s) => ({ ...s, usd: v })),
                                   true,
                                   'clock-in-usd',
                              )}
                              {box(
                                   copy.startKhr,
                                   amount.khr,
                                   (v) => setAmount((s) => ({ ...s, khr: v })),
                                   false,
                                   'clock-in-khr',
                              )}
                         </div>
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
                         {option.kind === 'handover' && (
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
                                        <div className="grid gap-4 sm:grid-cols-2">
                                             {box(
                                                  copy.addUsd,
                                                  added.usd,
                                                  (v) => setAdded((a) => ({ ...a, usd: v })),
                                                  true,
                                                  'clock-in-add-usd',
                                             )}
                                             {box(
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
