/** Add a payment method — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { requiredText, type SchemaField } from '@/shared/lib/validation'

import { PAYMENT_METHOD_LIMITS } from '../collections/payment-methods/constants'

export const paymentMethodSchema = z.object({
     name: requiredText(PAYMENT_METHOD_LIMITS.name),
})

export type PaymentMethodField = SchemaField<typeof paymentMethodSchema>
export type PaymentMethodInput = z.output<typeof paymentMethodSchema>

/** Field order on screen (the first invalid one gets focus) */
export const PAYMENT_METHOD_FIELDS: readonly PaymentMethodField[] = ['name']
