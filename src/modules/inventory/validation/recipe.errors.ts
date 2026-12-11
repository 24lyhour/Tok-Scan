/**
 * Error codes of recipes (inventory module) — never English text; `src/i18n/<lang>/inventory-recipes.ts
 * → errors` translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const RECIPE_ERROR_CODES = [
     'required',
     'numberInvalid',
     'duplicate',
     'tooMany',
     'notFound',
     'generic',
] as const
export type RecipeErrorCode = (typeof RECIPE_ERROR_CODES)[number]

export const validate = createValidator<RecipeErrorCode>()

export type RecipeFormState<F extends string> = FormState<F, RecipeErrorCode>
