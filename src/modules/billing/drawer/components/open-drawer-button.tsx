'use client'

import { History, LockOpen, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { type DrawerCurrencies, shownCurrencies } from '@/modules/tenancy/rules'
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
     requiredAmounts,
     validateDrawer,
} from '../../validation/drawer.schema'
import type { BillingErrorCode } from '../../validation/errors'
import { openCashDrawer } from '../actions'
import type { CarryOver } from '../data'
import { cashPair, PRIMARY, signedMoney } from './drawer-ui'
import { CountByNotes } from './note-grid'
import { RequiredAlert } from './required-alert'

/**
 * "Open drawer": the cash already in it (the float) — dollars and Riel, each kept on its own — then
 * cash payments can be taken. When the last shift left cash in the drawer (decided 2026-12-15) it
 * starts from that: the amounts are filled in to be counted (changed when different), cash can be
 * added on top, and "Start a new drawer instead" types a float by hand. Only the branch's drawer
 * currencies show (decided 2026-12-16), each to be typed — even 0.
 */
export function OpenDrawerButton({
     carry,
     currencies,
     triggerClassName = PRIMARY,
}: {
     carry?: CarryOver | null
     /** The currencies this branch's drawer counts (Settings → Shifts & accounting) */
     currencies: DrawerCurrencies
     /** The button's looks (full width in the payment window) */
     triggerClassName?: string
}) {
     const { m, locale } = useTranslations('billing')
     const copy = m.drawer
     const [fromLast, setFromLast] = useState(!!carry)
     const from = fromLast && carry ? carry : null
     // A currency switched off still shows when the last shift left some of it
     const shown = shownCurrencies(currencies, from?.left)
     return (
          <TokScanFormModal<OpenFromField, BillingErrorCode>
               title={copy.openTitle}
               placement="center"
               size="md"
               trigger={
                    <Button className={triggerClassName}>
                         <LockOpen aria-hidden className="size-4" />
                         {copy.open}
                    </Button>
               }
               action={openCashDrawer}
               validate={(data) =>
                    validateDrawer(
                         from ? openFromSchema : openDrawerSchema,
                         formValues(data),
                         requiredAmounts('open', shown),
                    )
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
                              <RequiredAlert form={form} />
                              <FloatFields form={form} start={from.left} shown={shown} />
                              <AddOn form={form} shown={shown} />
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
                              <RequiredAlert form={form} />
                              <FloatFields form={form} shown={shown} />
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
 * The float, inside the open modal: dollars and Riel — the branch's drawer currencies only, each
 * starting empty and required (decided 2026-12-16: the cashier types it, even 0; a currency not
 * shown is sent as 0). A big dollar amount gets a warning — Riel typed in the dollar field would
 * make every count of the day wrong. Starting from the last shift: filled in with what it left,
 * and a difference shows as it is typed.
 */
function FloatFields({
     form,
     start,
     shown,
}: {
     form: ModalForm<OpenFromField, BillingErrorCode>
     start?: { usd: number; khr: number }
     shown: DrawerCurrencies
}) {
     const copy = useTranslations('billing').m.drawer
     const [usd, setUsd] = useState(start ? start.usd.toFixed(2) : '')
     const [khr, setKhr] = useState(start ? String(Math.round(start.khr)) : '')
     const big = shown.khr && amountOf(usd) > DRAWER_LIMITS.floatWarn
     const diffUsd = start && shown.usd ? cashDifference(amountOf(usd), start.usd) : 0
     const diffKhr = start && shown.khr ? cashDifference(amountOf(khr), start.khr, 'KHR') : 0
     const field = (name: 'float' | 'floatKhr') => {
          const dollars = name === 'float'
          if (!(dollars ? shown.usd : shown.khr))
               return <input type="hidden" name={name} value="0" />
          return (
               <Field
                    id={form.id(name)}
                    label={dollars ? copy.float : copy.floatKhr}
                    hint={start || !dollars ? undefined : copy.floatHint}
                    error={form.error(name)}
                    required
               >
                    <input
                         {...form.fieldProps(name)}
                         inputMode={dollars ? 'decimal' : 'numeric'}
                         autoComplete="off"
                         required

                         value={dollars ? usd : khr}
                         onChange={(e) => {
                              ;(dollars ? setUsd : setKhr)(e.target.value)
                              form.clearError(name)
                         }}
                         className={`${inputClass} tabular`}
                    />
               </Field>
          )
     }
     return (
          <div className="space-y-4">
               <div className={cn('grid gap-4', shown.usd && shown.khr && 'sm:grid-cols-2')}>
                    {field('float')}
                    {field('floatKhr')}
               </div>
               <CountByNotes
                    currencies={[
                         ...(shown.usd ? (['USD'] as const) : []),
                         ...(shown.khr ? (['KHR'] as const) : []),
                    ]}
                    onTotal={(currency, text) => {
                         if (currency === 'USD') setUsd(text)
                         else setKhr(text)
                         form.clearError(currency === 'USD' ? 'float' : 'floatKhr')
                    }}
               />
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
function AddOn({
     form,
     shown,
}: {
     form: ModalForm<OpenFromField, BillingErrorCode>
     shown: DrawerCurrencies
}) {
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
               <div className={cn('grid gap-4', shown.usd && shown.khr && 'sm:grid-cols-2')}>
                    {(['addUsd', 'addKhr'] as const).map((name) =>
                         !(name === 'addUsd' ? shown.usd : shown.khr) ? (
                              <input key={name} type="hidden" name={name} value="0" />
                         ) : (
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
                         ),
                    )}
               </div>
          </section>
     )
}
