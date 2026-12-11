/**
 * Error codes of stock groups (inventory module). Zod schemas and server actions use these codes
 * as their message — never English text; `src/i18n/<lang>/inventory-stock-groups.ts → errors`
 * translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const STOCK_GROUP_ERROR_CODES = [
     'required',
     'tooLong',
     'numberInvalid',
     'tooMany',
     'inUse',
     'generic',
] as const
export type StockGroupErrorCode = (typeof STOCK_GROUP_ERROR_CODES)[number]

/** Validate a schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<StockGroupErrorCode>()

/** What the server actions return. */
export type StockGroupFormState<F extends string> = FormState<F, StockGroupErrorCode>
