/**
 * Error codes of stock items (inventory module). Zod schemas and collection hooks use
 * these codes as their message — never English text; `src/i18n/<lang>/inventory-stock-items.ts → errors`
 * translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const STOCK_ITEM_ERROR_CODES = [
     'required',
     'tooLong',
     'numberInvalid',
     'outletInvalid',
     'generic',
] as const
export type StockItemErrorCode = (typeof STOCK_ITEM_ERROR_CODES)[number]

/** Is this text one of our codes? (errors thrown by collection hooks carry a code) */
export const isStockItemErrorCode = (value: unknown): value is StockItemErrorCode =>
     STOCK_ITEM_ERROR_CODES.some((code) => code === value)

/** Validate a schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<StockItemErrorCode>()

/** What the server actions return. */
export type StockItemFormState<F extends string> = FormState<F, StockItemErrorCode>
