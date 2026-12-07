/**
 * Error codes of checkout payments (payment-methods module). Zod schemas and collection hooks use
 * these codes as their message — never English text; `src/i18n/<lang>/payment-methods-checkout-payments.ts → errors`
 * translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const CHECKOUT_PAYMENT_ERROR_CODES = ['required', 'tooLong', 'generic'] as const
export type CheckoutPaymentErrorCode = (typeof CHECKOUT_PAYMENT_ERROR_CODES)[number]

/** Is this text one of our codes? (errors thrown by collection hooks carry a code) */
export const isCheckoutPaymentErrorCode = (value: unknown): value is CheckoutPaymentErrorCode =>
     CHECKOUT_PAYMENT_ERROR_CODES.some((code) => code === value)

/** Validate a schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<CheckoutPaymentErrorCode>()

/** What the server actions return. */
export type CheckoutPaymentFormState<F extends string> = FormState<F, CheckoutPaymentErrorCode>
