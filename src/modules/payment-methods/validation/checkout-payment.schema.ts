/** Add a checkout payment — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { requiredText, type SchemaField } from '@/shared/lib/validation'

import { CHECKOUT_PAYMENT_LIMITS } from '../collections/checkout-payments/constants'

export const checkoutPaymentSchema = z.object({
     name: requiredText(CHECKOUT_PAYMENT_LIMITS.name),
})

export type CheckoutPaymentField = SchemaField<typeof checkoutPaymentSchema>
export type CheckoutPaymentInput = z.output<typeof checkoutPaymentSchema>

/** Field order on screen (the first invalid one gets focus) */
export const CHECKOUT_PAYMENT_FIELDS: readonly CheckoutPaymentField[] = ['name']
