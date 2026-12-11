/**
 * Error codes of the payment-methods module. Zod schemas and collection hooks use these codes as
 * their message — never English text; `src/i18n/<lang>/payment-methods.ts → errors` translates them.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const PAYMENT_METHODS_ERROR_CODES = [
     'required',
     'tooLong',
     'generic',
     /** Merchant ID: letters, digits, - and _ only */
     'merchantInvalid',
     /** First save: the API key is needed */
     'apiKeyRequired',
     /** "Turn on" before a successful Test connection */
     'testFirst',
     /** Guests keep at least one way to pay */
     'keepGuestMethod',
     /** The POS keeps at least one of ABA KHQR, card, cash */
     'keepPosMethod',
     /** Exchange rate: KHR per 1 USD between 1,000 and 10,000 */
     'rateRange',
     /** Automatic rate: rounding is not one we offer (1, 10, 50, 100) */
     'roundingInvalid',
     /** Automatic rate: adjustment beyond ±500 Riel */
     'adjustRange',
     /** Automatic rate: the market rate couldn't be fetched, and none was fetched before */
     'rateSource',
     /** Exchange rates: the last rate of a branch can't be deleted (one is always in use) */
     'lastRate',
     /** Exchange rates: a scheduled rate starts tomorrow or later */
     'dateInvalid',
     /** Taxes & charges: a % between 0 and 100 */
     'percentRange',
] as const
export type PaymentMethodsErrorCode = (typeof PAYMENT_METHODS_ERROR_CODES)[number]

/** Is this text one of our codes? (errors thrown by collection hooks carry a code) */
export const isPaymentMethodsErrorCode = (value: unknown): value is PaymentMethodsErrorCode =>
     PAYMENT_METHODS_ERROR_CODES.some((code) => code === value)

/** Validate a schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<PaymentMethodsErrorCode>()

/** What the server actions return. */
export type PaymentMethodsFormState<F extends string> = FormState<F, PaymentMethodsErrorCode>
