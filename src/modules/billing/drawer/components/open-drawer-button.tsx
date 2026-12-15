'use client'

import { History, LockOpen, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { type ModalForm, TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { Note } from '@/shared/components/ui/note'
import { formatTime, interpolate } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'
import { formValues } from '@/shared/lib/validation'

import { DRAWER_LIMITS } from '../../collections/cash-drawers/constants'
import { cashDifference } from '../../logic/drawer'
import {
     OPEN_FROM_FIELDS,
     type OpenFromField,
     openDrawerSchema,
     openFromSchema,
} from '../../validation/drawer.schema'
import { type BillingErrorCode, validate } from '../../validation/errors'
import { openCashDrawer } from '../actions'
import type { CarryOver } from '../data'
import { cashPair, PRIMARY, signedMoney } from './drawer-ui'

/**
 * "Open drawer": the cash already in it (the float) — dollars and Riel, each kept on its own — then
 * cash payments can be taken. When the last shift left cash in the drawer (decided 2026-12-15) it
 * starts from that: the amounts are filled in to be counted (changed when different), cash can be
 * added on top, and "Start a new drawer instead" types a float by hand.
 */
export function OpenDrawerButton({ carry }: { carry?: CarryOver | null }) {
     const { m, locale } = useTranslations('billing')
     const copy = m.drawer
     const [fromLast, setFromLast] = useState(!!carry)
     const from = fromLast && carry ? carry : null
     return (
          <TokScanFormModal<OpenFromField, BillingErrorCode>
               title={copy.openTitle}
               placement="center"
               size="md"
               trigger={
                    <Button className={PRIMARY}>
                         <LockOpen aria-hidden className="size-4" />
                         {copy.open}
                    </Button>
               }
               action={openCashDrawer}
               validate={(data) =>
                    from
                         ? validate(openFromSchema, formValues(data))
                         : validate(openDrawerSchema, formValues(data))
               }
               fields={OPEN_FROM_FIELDS}
               submitLabel={copy.open}
               pendingLabel={copy.opening}
               successMessage={copy.opened}
               errorText={(code) => m.errors[code]}
          >
               {(form) =>
                    from ? (
                         <div className="space-y-4">
                              <div
                                   data-testid="carry-over"
                                   className="flex items-start gap-3 rounded-2xl bg-brand-50 p-4"
                              >
                                   <History aria-hidden className="mt-0.5 size-5 text-brand-700" />
                                   <div className="min-w-0">
                                        <p className="font-semibold text-ink">
                                             {interpolate(copy.carryTitle, {
                                                  name: from.by,
                                                  amount: cashPair(from.left.usd, from.left.khr),
                                             })}{' '}
                                             <span className="font-normal text-ink-2">
                                                  ·{' '}
                                                  {formatTime(
                                                       clockAtRestaurant(new Date(from.closedAt))
                                                            .time,
                                                       locale,
                                                  )}
                                             </span>
                                        </p>
                                        <p className="text-sm text-ink-2">{copy.carryHint}</p>
                                   </div>
                              </div>
                              <input type="hidden" name="fromDrawerId" value={from.id} />
                              <FloatFields form={form} start={from.left} />
                              <AddOn form={form} />
                              <button
                                   type="button"
                                   onClick={() => setFromLast(false)}
                                   className="text-sm font-semibold text-brand-700 underline"
                              >
                                   {copy.startNew}
                              </button>
                         </div>
                    ) : (
                         <div className="space-y-4">
                              <FloatFields form={form} />
                              {carry && (
                                   <button
                                        type="button"
                                        onClick={() => setFromLast(true)}
                                        className="text-sm font-semibold text-brand-700 underline"
                                   >
                                        {copy.fromLastShift}
                                   </button>
                              )}
                         </div>
                    )
               }
          </TokScanFormModal>
     )
}

const amountOf = (text: string) => {
     const n = Number(text.replace(/,/g, ''))
     return Number.isFinite(n) && n >= 0 ? n : 0
}

/**
 * The float, inside the open modal: dollars and Riel. A big dollar amount gets a warning — Riel
 * typed in the dollar field would make every count of the day wrong. Starting from the last shift:
 * filled in with what it left, and a difference shows as it is typed.
 */
function FloatFields({
     form,
     start,
}: {
     form: ModalForm<OpenFromField, BillingErrorCode>
     start?: { usd: number; khr: number }
}) {
     const copy = useTranslations('billing').m.drawer
     const [usd, setUsd] = useState(start ? start.usd.toFixed(2) : '0')
     const [khr, setKhr] = useState(start ? String(Math.round(start.khr)) : '0')
     const big = amountOf(usd) > DRAWER_LIMITS.floatWarn
     const diffUsd = start ? cashDifference(amountOf(usd), start.usd) : 0
     const diffKhr = start ? cashDifference(amountOf(khr), start.khr, 'KHR') : 0
     return (
          <div className="space-y-4">
               <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                         id={form.id('float')}
                         label={copy.float}
                         hint={start ? undefined : copy.floatHint}
                         error={form.error('float')}
                         required
                    >
                         <input
                              {...form.fieldProps('float')}
                              inputMode="decimal"
                              autoComplete="off"
                              required
                              value={usd}
                              onChange={(e) => {
                                   setUsd(e.target.value)
                                   form.clearError('float')
                              }}
                              className={`${inputClass} tabular`}
                         />
                    </Field>
                    <Field
                         id={form.id('floatKhr')}
                         label={copy.floatKhr}
                         error={form.error('floatKhr')}
                    >
                         <input
                              {...form.fieldProps('floatKhr')}
                              inputMode="numeric"
                              autoComplete="off"
                              value={khr}
                              onChange={(e) => {
                                   setKhr(e.target.value)
                                   form.clearError('floatKhr')
                              }}
                              className={`${inputClass} tabular`}
                         />
                    </Field>
               </div>
               {big && <Note>{copy.floatBig}</Note>}
               {(diffUsd !== 0 || diffKhr !== 0) && (
                    <Note>
                         {interpolate(copy.carryDiff, {
                              amount: [
                                   diffUsd !== 0 ? signedMoney(diffUsd) : '',
                                   diffKhr !== 0 ? signedMoney(diffKhr, 'KHR') : '',
                              ]
                                   .filter(Boolean)
                                   .join(' · '),
                         })}
                    </Note>
               )}
          </div>
     )
}

/** "Add cash" on top of what the last shift left: a pay in each (closed: nothing added) */
function AddOn({ form }: { form: ModalForm<OpenFromField, BillingErrorCode> }) {
     const copy = useTranslations('billing').m.drawer
     const [open, setOpen] = useState(false)
     if (!open) {
          return (
               <>
                    <input type="hidden" name="addUsd" value="0" />
                    <input type="hidden" name="addKhr" value="0" />
                    <button
                         type="button"
                         onClick={() => setOpen(true)}
                         className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-brand-500 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50"
                    >
                         <Plus aria-hidden className="size-4" />
                         {copy.addOn}
                    </button>
               </>
          )
     }
     return (
          <section className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4">
               <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                         <h3 className="text-sm font-semibold text-ink">{copy.addTitle}</h3>
                         <p className="text-xs text-ink-2">{copy.addHint}</p>
                    </div>
                    <button
                         type="button"
                         onClick={() => {
                              setOpen(false)
                              form.clearError('addUsd')
                              form.clearError('addKhr')
                         }}
                         aria-label={copy.addRemove}
                         className="flex size-8 items-center justify-center rounded-lg text-ink-2 hover:bg-white hover:text-ink"
                    >
                         <X aria-hidden className="size-4" />
                    </button>
               </div>
               <div className="grid gap-4 sm:grid-cols-2">
                    {(['addUsd', 'addKhr'] as const).map((name) => (
                         <Field
                              key={name}
                              id={form.id(name)}
                              label={copy[name]}
                              error={form.error(name)}
                         >
                              <input
                                   {...form.fieldProps(name)}
                                   inputMode={name === 'addUsd' ? 'decimal' : 'numeric'}
                                   autoComplete="off"
                                   placeholder="0"
                                   onChange={() => form.clearError(name)}
                                   className={cn(inputClass, 'tabular bg-white')}
                              />
                         </Field>
                    ))}
               </div>
          </section>
     )
}
