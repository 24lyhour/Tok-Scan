/**
 * Error codes of the inventory module. Zod schemas and collection hooks use
 * these codes as their message — never English text; `src/i18n/<lang>/inventory.ts → errors`
 * translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const INVENTORY_ERROR_CODES = ['required', 'tooLong', 'generic'] as const
export type InventoryErrorCode = (typeof INVENTORY_ERROR_CODES)[number]

/** Is this text one of our codes? (errors thrown by collection hooks carry a code) */
export const isInventoryErrorCode = (value: unknown): value is InventoryErrorCode =>
     INVENTORY_ERROR_CODES.some((code) => code === value)

/** Validate a schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<InventoryErrorCode>()

/** What the server actions return. */
export type InventoryFormState<F extends string> = FormState<F, InventoryErrorCode>
