'use client'

import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { ChoiceChips, Field, inputClass } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import {
     REFUND_LIMITS,
     REFUND_REASONS,
     type RefundReason,
} from '../../collections/refunds/constants'
import { REFUND_FIELDS, refundSchema } from '../../validation/adjust.schema'
import { validate } from '../../validation/errors'
import { refundOfPayment } from '../adjust-actions'
import { PinField } from './pin-field'

/**
 * 🛡 "Refund" a payment (guide p.12 modal): how much (at most what is left), why, a manager's PIN.
 * Refunds are new ledger entries; cash comes out of the drawer.
 */
export function RefundButton({
     paymentId,
     invoice,
     subtitle,
     max,
     staffMode,
     method,
}: {
     /** A split payment: which part ("Refund · KHQR"); else just "Refund" */
     method?: string
     paymentId: number
     invoice: string
     /** "TXN-8F3K19EF · Cash" */
     subtitle: string
     max: number
     staffMode: boolean
}) {
     const { m } = useTranslations('billing')
     const copy = m.desk
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const [reason, setReason] = useState<RefundReason>('wrongOrder')
     return (
          <TokScanFormModal
               title={interpolate(copy.refundTitle, { invoice })}
               description={`${subtitle} · ${interpolate(copy.refundMax, { amount: money(max) })}`}
               placement="center"
               size="sm"
               trigger={
                    <Button
                         aria-label={[interpolate(copy.refundLabel, { invoice }), method]
                              .filter(Boolean)
                              .join(' · ')}
                         className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-ink hover:bg-paper"
                    >
                         <Undo2 aria-hidden className="size-3.5" />
                         {method ? `${copy.refund} · ${method}` : copy.refund}
                    </Button>
               }
               action={refundOfPayment}
               validate={(data) => validate(refundSchema, formValues(data))}
               fields={REFUND_FIELDS}
               submitLabel={copy.confirmRefund}
               pendingLabel={copy.saving}
               successMessage={copy.refundSaved}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4">
                         <input type="hidden" name="paymentId" value={paymentId} />
                         <Field
                              id={form.id('amount')}
                              label={copy.refundAmount}
                              error={form.error('amount')}
                              required
                         >
                              <input
                                   {...form.fieldProps('amount')}
                                   inputMode="decimal"
                                   autoComplete="off"
                                   defaultValue={max.toFixed(2)}
                                   required
                                   onChange={() => form.clearError('amount')}
                                   className={`${inputClass} tabular`}
                              />
                         </Field>
                         <Field
                              id={form.id('reason')}
                              label={copy.refundReason}
                              error={form.error('reason')}
                              required
                         >
                              <ChoiceChips
                                   id={form.id('reason')}
                                   name="reason"
                                   label={copy.refundReason}
                                   options={REFUND_REASONS.map((r) => ({
                                        value: r,
                                        label: copy.refundReasons[r],
                                   }))}
                                   value={reason}
                                   onChange={setReason}
                                   required
                                   size="sm"
                              />
                         </Field>
                         <Field
                              id={form.id('note')}
                              label={copy.refundNote}
                              error={form.error('note')}
                         >
                              <input
                                   {...form.fieldProps('note')}
                                   maxLength={REFUND_LIMITS.note}
                                   onChange={() => form.clearError('note')}
                                   className={inputClass}
                              />
                         </Field>
                         {staffMode && <PinField form={form} />}
                         <p className="text-xs text-ink-3">{copy.refundNotice}</p>
                    </div>
               )}
          </TokScanFormModal>
     )
}
