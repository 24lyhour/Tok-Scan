/**
 * Error codes of stock transfers (inventory module) — never English text;
 * `src/i18n/<lang>/inventory-transfers.ts → errors` translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const TRANSFER_ERROR_CODES = [
     'required',
     'tooLong',
     'numberInvalid',
     'linesRequired',
     'duplicate',
     'tooMany',
     'sameLocation',
     'notFound',
     'generic',
] as const
export type TransferErrorCode = (typeof TRANSFER_ERROR_CODES)[number]

export const validate = createValidator<TransferErrorCode>()

export type TransferFormState<F extends string> = FormState<F, TransferErrorCode>
