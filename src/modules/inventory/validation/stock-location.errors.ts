/**
 * Error codes of stock locations (inventory module). Zod schemas and collection hooks use
 * these codes as their message — never English text; `src/i18n/<lang>/inventory-stock-locations.ts → errors`
 * translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const STOCK_LOCATION_ERROR_CODES = ['required', 'tooLong', 'tooMany', 'generic'] as const
export type StockLocationErrorCode = (typeof STOCK_LOCATION_ERROR_CODES)[number]

/** Is this text one of our codes? (errors thrown by collection hooks carry a code) */
export const isStockLocationErrorCode = (value: unknown): value is StockLocationErrorCode =>
     STOCK_LOCATION_ERROR_CODES.some((code) => code === value)

/** Validate a schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<StockLocationErrorCode>()

/** What the server actions return. */
export type StockLocationFormState<F extends string> = FormState<F, StockLocationErrorCode>
