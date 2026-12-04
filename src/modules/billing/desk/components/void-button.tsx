'use client'

import { Ban } from 'lucide-react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { interpolate } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import { VOID_FIELDS, voidSchema } from '../../validation/adjust.schema'
import { validate } from '../../validation/errors'
import { voidOrderOfBill } from '../adjust-actions'
import { PinField } from './pin-field'

/** 🛡 "Void" one order of the bill (decision #17): a reason and a manager's approval */
export function VoidButton({
     orderId,
     number,
     staffMode,
}: {
     orderId: number
     /** e.g. #0152 */
     number: string
     staffMode: boolean
}) {
     const { m } = useTranslations('billing')
     const copy = m.desk
     return (
          <TokScanFormModal
               title={interpolate(copy.voidTitle, { number })}
               description={copy.voidBody}
               placement="center"
               size="sm"
               trigger={
                    <Button
                         aria-label={interpolate(copy.voidLabel, { number })}
                         className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-error hover:bg-error/10"
                    >
                         <Ban aria-hidden className="size-3.5" />
                         {copy.void}
                    </Button>
               }
               action={voidOrderOfBill}
               validate={(data) => validate(voidSchema, formValues(data))}
               fields={VOID_FIELDS}
               submitLabel={copy.void}
               pendingLabel={copy.saving}
               successMessage={copy.voided}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4">
                         <input type="hidden" name="orderId" value={orderId} />
                         <Field
                              id={form.id('reason')}
                              label={copy.voidReason}
                              error={form.error('reason')}
                              required
                         >
                              <input
                                   {...form.fieldProps('reason')}
                                   maxLength={120}
                                   placeholder={copy.voidReasonPlaceholder}
                                   required
                                   onChange={() => form.clearError('reason')}
                                   className={inputClass}
                              />
                         </Field>
                         {staffMode && <PinField form={form} />}
                    </div>
               )}
          </TokScanFormModal>
     )
}
