/**
 * Error codes of goods received (inventory module) — never English text;
 * `src/i18n/<lang>/inventory-receipts.ts → errors` translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const RECEIPT_ERROR_CODES = [
     'required',
     'tooLong',
     'numberInvalid',
     'linesRequired',
     'duplicate',
     'tooMany',
     'notFound',
     'generic',
] as const
export type ReceiptErrorCode = (typeof RECEIPT_ERROR_CODES)[number]

export const validate = createValidator<ReceiptErrorCode>()

export type ReceiptFormState<F extends string> = FormState<F, ReceiptErrorCode>
