'use client'

import { Lock } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { type ModalForm, TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'
import { cn } from '@/shared/lib/utils'

import { DRAWER_LIMITS } from '../../collections/cash-drawers/constants'
import { cashDifference, countedTotal, differenceKind } from '../../logic/drawer'
import {
     CLOSE_DRAWER_FIELDS,
     type CloseDrawerField,
     closeDrawerSchema,
} from '../../validation/drawer.schema'
import { type BillingErrorCode, validate } from '../../validation/errors'
import { closeCashDrawer } from '../actions'
import { DIFFERENCE_TONE, money, PRIMARY, signedMoney } from './drawer-ui'

/**
 * "Close drawer": count the dollars and the Riel; the counted total (Riel at the branch's rate)
 * against what's expected shows live — Even, Over or Short. A difference needs a note.
 */
export function CloseDrawerButton({
     drawerId,
     expected,
     rate,
}: {
     drawerId: number
     expected: number
     /** KHR per USD (0 = Riel can't be counted) */
     rate: number
}) {
     const { m } = useTranslations('billing')
     const copy = m.drawer
     return (
          <TokScanFormModal
               title={copy.closeTitle}
               description={copy.closeBody}
               placement="center"
               size="sm"
               trigger={
                    <Button className={PRIMARY}>
                         <Lock aria-hidden className="size-4" />
                         {copy.close}
                    </Button>
               }
               action={closeCashDrawer}
               validate={(data) => validate(closeDrawerSchema, formValues(data))}
               fields={CLOSE_DRAWER_FIELDS}
               submitLabel={copy.close}
               pendingLabel={copy.closing}
               successMessage={copy.closedToast}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <CountFields form={form} drawerId={drawerId} expected={expected} rate={rate} />
               )}
          </TokScanFormModal>
     )
}

/** The count, inside the open modal: every opening starts from an empty count */
function CountFields({
     form,
     drawerId,
     expected,
     rate,
}: {
     form: ModalForm<CloseDrawerField, BillingErrorCode>
     drawerId: number
     expected: number
     rate: number
}) {
     const copy = useTranslations('billing').m.drawer
     const [usd, setUsd] = useState('')
     const [khr, setKhr] = useState('0')
     const amount = (text: string) => {
          const n = Number(text.replace(/,/g, ''))
          return Number.isFinite(n) && n >= 0 ? n : 0
     }
     const counted = countedTotal(amount(usd), amount(khr), rate)
     const difference = cashDifference(counted, expected)
     const kind = differenceKind(difference)

     return (
          <div className="space-y-4">
               <input type="hidden" name="drawerId" value={drawerId} />
               <p className="flex items-baseline justify-between text-sm text-ink-2">
                    {copy.expected}
                    <span className="tabular text-lg font-bold text-ink">{money(expected)}</span>
               </p>
               <Field
                    id={form.id('countedUsd')}
                    label={copy.countedUsd}
                    error={form.error('countedUsd')}
                    required
               >
                    <input
                         {...form.fieldProps('countedUsd')}
                         inputMode="decimal"
                         autoComplete="off"
                         required
                         value={usd}
                         onChange={(e) => {
                              setUsd(e.target.value)
                              form.clearError('countedUsd')
                         }}
                         className={`${inputClass} tabular`}
                    />
               </Field>
               {rate > 0 && (
                    <Field
                         id={form.id('countedKhr')}
                         label={copy.countedKhr}
                         error={form.error('countedKhr')}
                    >
                         <input
                              {...form.fieldProps('countedKhr')}
                              inputMode="numeric"
                              autoComplete="off"
                              value={khr}
                              onChange={(e) => {
                                   setKhr(e.target.value)
                                   form.clearError('countedKhr')
                              }}
                              className={`${inputClass} tabular`}
                         />
                    </Field>
               )}
               {rate === 0 && <input type="hidden" name="countedKhr" value="0" />}
               <dl
                    aria-live="polite"
                    className="tabular space-y-1 rounded-xl bg-paper px-3 py-2 text-sm"
               >
                    <div className="flex justify-between text-ink-2">
                         <dt>{copy.counted}</dt>
                         <dd>{money(counted)}</dd>
                    </div>
                    <div className="flex items-center justify-between font-semibold text-ink">
                         <dt>{copy.difference}</dt>
                         <dd className="flex items-center gap-2">
                              {signedMoney(difference)}
                              <span
                                   className={cn(
                                        'rounded-full px-2 py-0.5 text-xs',
                                        DIFFERENCE_TONE[kind],
                                   )}
                              >
                                   {copy.diff[kind]}
                              </span>
                         </dd>
                    </div>
               </dl>
               <Field
                    id={form.id('note')}
                    label={copy.note}
                    error={form.error('note')}
                    required={usd.trim() !== '' && difference !== 0}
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
