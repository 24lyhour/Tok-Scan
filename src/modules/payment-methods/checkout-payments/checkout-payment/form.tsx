'use client'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import { CHECKOUT_PAYMENT_LIMITS } from '../../collections/checkout-payments/constants'
import { validate } from '../../validation/checkout-payment.errors'
import {
     CHECKOUT_PAYMENT_FIELDS,
     checkoutPaymentSchema,
} from '../../validation/checkout-payment.schema'
import { saveCheckoutPayment } from './actions'

/** Add a checkout payment — the standard form drawer (right). */
export function CheckoutPaymentFormModal({
     isOpen,
     onOpenChange,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
}) {
     const { m } = useTranslations('paymentMethodsCheckoutPayments')
     const copy = m.form

     return (
          <TokScanFormModal
               title={copy.addTitle}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveCheckoutPayment}
               validate={(data) => validate(checkoutPaymentSchema, formValues(data))}
               fields={CHECKOUT_PAYMENT_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         <Field
                              id={form.id('name')}
                              label={copy.name}
                              error={form.error('name')}
                              required
                         >
                              <input
                                   {...form.fieldProps('name')}
                                   required
                                   autoFocus
                                   maxLength={CHECKOUT_PAYMENT_LIMITS.name}
                                   onChange={() => form.clearError('name')}
                                   className={inputClass}
                              />
                         </Field>
                    </div>
               )}
          </TokScanFormModal>
     )
}
