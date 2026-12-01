/**
 * Every tables error code (Module 10). Zod schemas use these codes as their message — never
 * English text; `src/i18n/<lang>/tables.ts → errors` translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const TABLES_ERROR_CODES = [
     'required',
     'tooLong',
     'seatsInvalid',
     /** The chosen menu isn't this restaurant's (collection hook) */
     'menuInvalid',
     'generic',
] as const
export type TablesErrorCode = (typeof TABLES_ERROR_CODES)[number]

/** Validate any tables schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<TablesErrorCode>()

/** What every tables form action returns. */
export type TablesFormState<F extends string> = FormState<F, TablesErrorCode>
