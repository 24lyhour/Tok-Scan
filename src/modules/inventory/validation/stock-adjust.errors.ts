/**
 * Error codes of stock adjustments (inventory module). Zod schemas and the server use these codes
 * as their message — never English text; `src/i18n/<lang>/inventory-stock.ts → errors` translates
 * each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const STOCK_ADJUST_ERROR_CODES = [
     'required',
     'tooLong',
     'numberInvalid',
     'notFound',
     'generic',
] as const
export type StockAdjustErrorCode = (typeof STOCK_ADJUST_ERROR_CODES)[number]

/** Validate a schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<StockAdjustErrorCode>()

/** What the server action returns. */
export type StockAdjustFormState<F extends string> = FormState<F, StockAdjustErrorCode>
