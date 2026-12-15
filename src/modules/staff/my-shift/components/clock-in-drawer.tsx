'use client'

import { History, LogIn, Plus, X } from 'lucide-react'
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

/**
 * "Clock in" for staff who take cash (decided 2026-12-15): never automatic — they tap it, and their
 * cash drawer opens with the shift. When the last shift left cash it starts from that (filled in
 * to be counted, a difference shows), with "Add on" for cash put in on top; else, or after "Start a
 * new drawer instead", the starting cash is typed.
 */
export function ClockInWithDrawer({ carry, className }: { carry: CarryOver; className: string }) {
     const { m } = useTranslations('staff')
     const common = useTranslations('common').m
     const copy = m.myShift
     const [pending, startTransition] = useTransition()
     const [fromLast, setFromLast] = useState(!!carry)
     const from = fromLast ? carry : null
     const startText = (c: Cash | undefined) => ({
          usd: c ? c.usd.toFixed(2) : '0',
          khr: c ? String(Math.round(c.khr)) : '0',
     })
     const [start, setStart] = useState(startText(carry?.left))
     const [addOn, setAddOn] = useState(false)
     const [added, setAdded] = useState({ usd: '', khr: '' })

     const choose = (next: boolean) => {
          setFromLast(next)
          setStart(startText(next ? carry?.left : undefined))
          setAddOn(false)
          setAdded({ usd: '', khr: '' })
     }

     const usd = amountOf(start.usd)
     const khr = amountOf(start.khr)
     const diffUsd = from && usd !== null ? Math.round((usd - from.left.usd) * 100) / 100 : 0
     const diffKhr = from && khr !== null ? Math.round(khr - from.left.khr) : 0

     const submit = (close: () => void) => {
          const addUsd = addOn ? amountOf(added.usd) : 0
          const addKhr = addOn ? amountOf(added.khr) : 0
          if (usd === null || khr === null || addUsd === null || addKhr === null) {
               toast.error(m.errors.amountInvalid)
               return
          }
          startTransition(async () => {
               const result = await clockInAction({
                    start: from ? 'carry' : 'new',
                    fromDrawerId: from?.id ?? null,
                    usd,
                    khr: Math.round(khr),
                    addUsd: from ? addUsd : 0,
                    addKhr: from ? Math.round(addKhr) : 0,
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
                         {from && (
                              <div
                                   data-testid="clock-in-carry"
                                   className="flex items-start gap-3 rounded-2xl bg-brand-50 p-4"
                              >
                                   <History aria-hidden className="mt-0.5 size-5 text-brand-700" />
                                   <div className="min-w-0">
                                        <p className="font-semibold text-ink">
                                             {interpolate(copy.carryLine, {
                                                  name: from.by,
                                                  amount: pair(from.left),
                                             })}
                                        </p>
                                        <p className="text-sm text-ink-2">{copy.carryHint}</p>
                                   </div>
                              </div>
                         )}
                         <div className="grid gap-4 sm:grid-cols-2">
                              {box(
                                   copy.startUsd,
                                   start.usd,
                                   (v) => setStart((s) => ({ ...s, usd: v })),
                                   true,
                                   'clock-in-usd',
                              )}
                              {box(
                                   copy.startKhr,
                                   start.khr,
                                   (v) => setStart((s) => ({ ...s, khr: v })),
                                   false,
                                   'clock-in-khr',
                              )}
                         </div>
                         {(diffUsd !== 0 || diffKhr !== 0) && (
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
                         {from &&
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
                                                       setAdded({ usd: '', khr: '' })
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
                         {carry && (
                              <button
                                   type="button"
                                   onClick={() => choose(!fromLast)}
                                   className="block text-sm font-semibold text-brand-700 underline"
                              >
                                   {fromLast ? copy.startNew : copy.fromLast}
                              </button>
                         )}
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
