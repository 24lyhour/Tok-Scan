/**
 * Error codes of stocktakes (inventory module) — never English text;
 * `src/i18n/<lang>/inventory-stocktakes.ts → errors` translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const STOCKTAKE_ERROR_CODES = [
     'required',
     'tooLong',
     'numberInvalid',
     'alreadyOpen',
     'noItems',
     'nothingCounted',
     'notFound',
     'generic',
] as const
export type StocktakeErrorCode = (typeof STOCKTAKE_ERROR_CODES)[number]

export const validate = createValidator<StocktakeErrorCode>()

export type StocktakeFormState<F extends string> = FormState<F, StocktakeErrorCode>
