/** Every template error code; `src/i18n/<lang>/templates.ts → errors` translates each one. */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const TEMPLATE_ERROR_CODES = [
     'templateLocked',
     // branch info form (Profile tab)
     'tooLong',
     'phoneInvalid',
     'days',
     'time',
     'generic',
] as const
export type TemplateErrorCode = (typeof TEMPLATE_ERROR_CODES)[number]

export const isTemplateErrorCode = (value: unknown): value is TemplateErrorCode =>
     TEMPLATE_ERROR_CODES.some((code) => code === value)

export const validate = createValidator<TemplateErrorCode>()
export type TemplateFormState<F extends string> = FormState<F, TemplateErrorCode>
