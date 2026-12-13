/**
 * Every menu error code (Module 8). Zod schemas and collection hooks use these codes as their
 * message — never English text; `src/i18n/<lang>/catalog.ts → errors` translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const MENU_ERROR_CODES = [
     'required',
     'tooLong',
     'priceInvalid',
     'outletInvalid',
     'prepInvalid',
     'optionsInvalid',
     'photoType',
     'photoSize',
     /** The chosen category isn't this restaurant's (collection hook) */
     'categoryInvalid',
     /** A category that still has dishes can't be deleted (collection hook) */
     'categoryInUse',
     /** The plan's menu limit is reached (free trial / Starter: 3) */
     'menuLimit',
     /** A chosen menu isn't this restaurant's (collection hook) */
     'menuInvalid',
     /** With menus, a category must be ticked in at least one */
     'menusRequired',
     /** Menu schedule: choose at least one day / a valid time */
     'days',
     'time',
     'generic',
] as const
export type MenuErrorCode = (typeof MENU_ERROR_CODES)[number]

/** Is this text one of our codes? (errors thrown by collection hooks carry a code) */
export const isMenuErrorCode = (value: unknown): value is MenuErrorCode =>
     MENU_ERROR_CODES.some((code) => code === value)

/** Validate any menu schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<MenuErrorCode>()

/** What every menu server action returns. */
export type MenuFormState<F extends string> = FormState<F, MenuErrorCode>
