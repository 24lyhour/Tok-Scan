'use client'

import { Percent } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { type ModalForm, TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import { DISCOUNT_LIMITS } from '../../collections/discounts/constants'
import { discountPermission, needsPin } from '../../logic/approval'
import { DISCOUNT_FIELDS, type DiscountField, discountSchema } from '../../validation/adjust.schema'
import { type BillingErrorCode, validate } from '../../validation/errors'
import { saveDiscount } from '../adjust-actions'
import { PinField } from './pin-field'

const QUICK = [5, 10, 15, 20] as const

/**
 * "% Discount" on the bill (guide p.14): the %, why, and — above 10 % on a staff device — a
 * manager's PIN. 0 % removes it.
 */
export function DiscountButton({
     sessionId,
     current,
     staffMode,
}: {
     sessionId: number
     current: { percent: number; reason: string } | null
     staffMode: boolean
}) {
     const { m } = useTranslations('billing')
     const copy = m.desk
     return (
          <TokScanFormModal
               title={copy.discountTitle}
               placement="center"
               size="sm"
               trigger={
                    <Button className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-paper">
                         <Percent aria-hidden className="size-4" />
                         {copy.addDiscount}
                    </Button>
               }
               action={saveDiscount}
               validate={(data) => validate(discountSchema, formValues(data))}
               fields={DISCOUNT_FIELDS}
               submitLabel={copy.saveDiscount}
               pendingLabel={copy.saving}
               successMessage={copy.discountSaved}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <DiscountFields
                         form={form}
                         sessionId={sessionId}
                         current={current}
                         staffMode={staffMode}
                    />
               )}
          </TokScanFormModal>
     )
}

function DiscountFields({
     form,
     sessionId,
     current,
     staffMode,
}: {
     form: ModalForm<DiscountField, BillingErrorCode>
     sessionId: number
     current: { percent: number; reason: string } | null
     staffMode: boolean
}) {
     const copy = useTranslations('billing').m.desk
     const [percent, setPercent] = useState(String(current?.percent ?? ''))
     const value = Number(percent)
     const pin = staffMode && Number.isFinite(value) && needsPin(discountPermission(value))
     return (
          <div className="space-y-4">
               <input type="hidden" name="sessionId" value={sessionId} />
               <Field
                    id={form.id('percent')}
                    label={copy.percent}
                    hint={copy.percentHint}
                    error={form.error('percent')}
                    required
               >
                    <input
                         {...form.fieldProps('percent')}
                         inputMode="decimal"
                         autoComplete="off"
                         required
                         value={percent}
                         onChange={(e) => {
                              setPercent(e.target.value)
                              form.clearError('percent')
                         }}
                         className={`${inputClass} tabular`}
                    />
               </Field>
               <div role="group" aria-label={copy.quick} className="-mt-2 flex flex-wrap gap-2">
                    {QUICK.map((p) => (
                         <button
                              key={p}
                              type="button"
                              onClick={() => setPercent(String(p))}
                              className="h-9 rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {p}%
                         </button>
                    ))}
               </div>
               <Field
                    id={form.id('reason')}
                    label={copy.discountReason}
                    error={form.error('reason')}
                    required
               >
                    <input
                         {...form.fieldProps('reason')}
                         maxLength={DISCOUNT_LIMITS.reason}
                         placeholder={copy.discountReasonPlaceholder}
                         defaultValue={current?.reason ?? ''}
                         required
                         onChange={() => form.clearError('reason')}
                         className={inputClass}
                    />
               </Field>
               {pin && <PinField form={form} />}
          </div>
     )
}
