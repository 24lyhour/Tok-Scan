/** The cash drawer forms (Module 3 spec §4) — shared by the forms and the server actions. */
import { z } from 'zod'

import type { DrawerCurrencies } from '@/modules/tenancy/rules'
import {
     type FieldErrors,
     numberField,
     optionalText,
     requiredText,
     type SchemaField,
     type Validation,
} from '@/shared/lib/validation'

import { DRAWER_LIMITS } from '../collections/cash-drawers/constants'
import {
     CASH_CURRENCIES,
     MOVEMENT_KINDS,
     MOVEMENT_LIMITS,
} from '../collections/cash-movements/constants'
import { type BillingErrorCode, validate } from './errors'

/** USD with at most 2 decimals */
const usd = (min: number) =>
     numberField('amountInvalid', min, DRAWER_LIMITS.amount).refine(
          (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
          'amountInvalid',
     )

/** Whole Riel (left out — no rate set, so no Riel field — is 0) */
const riel = (min: number) =>
     z.preprocess(
          (v) => v ?? '0',
          numberField('amountInvalid', min, DRAWER_LIMITS.riel).refine(
               Number.isInteger,
               'amountInvalid',
          ),
     )

/** Open drawer: the cash it starts with, dollars and Riel (either may be 0) */
export const openDrawerSchema = z.object({ float: usd(0), floatKhr: riel(0) })
export type OpenDrawerField = SchemaField<typeof openDrawerSchema>
export const OPEN_DRAWER_FIELDS: readonly OpenDrawerField[] = ['float', 'floatKhr']

/** Pay in / pay out, in dollars (to the cent) or in Riel (whole) */
export const movementSchema = z
     .object({
          kind: z.enum(MOVEMENT_KINDS, 'required'),
          currency: z.enum(CASH_CURRENCIES, 'required').default('USD'),
          amount: numberField('amountInvalid', 0.01, DRAWER_LIMITS.riel),
          reason: requiredText(MOVEMENT_LIMITS.reason),
     })
     .superRefine((m, ctx) => {
          const ok =
               m.currency === 'KHR'
                    ? Number.isInteger(m.amount) && m.amount >= 1
                    : m.amount <= DRAWER_LIMITS.amount &&
                      Math.abs(m.amount * 100 - Math.round(m.amount * 100)) < 1e-6
          if (!ok) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'amountInvalid' })
     })
export type MovementField = SchemaField<typeof movementSchema>
export const MOVEMENT_FIELDS: readonly MovementField[] = ['kind', 'currency', 'amount', 'reason']

/** The cash counted, in dollars and in Riel; a note (required when either doesn't match) */
const countSchema = z.object({
     countedUsd: usd(0),
     countedKhr: riel(0),
     note: optionalText(DRAWER_LIMITS.note),
})
const COUNT_FIELDS = ['countedUsd', 'countedKhr', 'note'] as const

/**
 * Close drawer: the count, and what stays in the drawer for the next shift (decided 2026-12-15 —
 * never more than counted; the rest is taken out)
 */
export const closeDrawerSchema = countSchema
     .extend({ leftUsd: usd(0), leftKhr: riel(0) })
     .superRefine((c, ctx) => {
          if (c.leftUsd > c.countedUsd + 1e-9)
               ctx.addIssue({ code: 'custom', path: ['leftUsd'], message: 'leftTooMuch' })
          if (c.leftKhr > c.countedKhr)
               ctx.addIssue({ code: 'custom', path: ['leftKhr'], message: 'leftTooMuch' })
     })
export type CloseDrawerField = SchemaField<typeof closeDrawerSchema>
export const CLOSE_DRAWER_FIELDS: readonly CloseDrawerField[] = [
     ...COUNT_FIELDS,
     'leftUsd',
     'leftKhr',
]

/**
 * Open drawer from the last shift's cash (decided 2026-12-15): the float is the count of what was
 * left; cash added on top, optionally
 */
export const openFromSchema = openDrawerSchema.extend({ addUsd: usd(0), addKhr: riel(0) })
export type OpenFromField = SchemaField<typeof openFromSchema>
export const OPEN_FROM_FIELDS: readonly OpenFromField[] = [
     ...OPEN_DRAWER_FIELDS,
     'addUsd',
     'addKhr',
]

/**
 * Continue someone's drawer (a handover): the count (filled in with what it should hold, fixed by
 * hand when different) and, optionally, cash the incoming cashier adds to it (a pay in)
 */
export const continueDrawerSchema = countSchema.extend({ addUsd: usd(0), addKhr: riel(0) })
export type ContinueDrawerField = SchemaField<typeof continueDrawerSchema>
export const CONTINUE_DRAWER_FIELDS: readonly ContinueDrawerField[] = [
     ...COUNT_FIELDS,
     'addUsd',
     'addKhr',
]

/** Every field of the count modal (closing, or a handover) */
export type DrawerCountField = CloseDrawerField | ContinueDrawerField

/** Each drawer form's amount fields, per currency */
const AMOUNT_FIELDS = {
     open: { usd: ['float'], khr: ['floatKhr'] },
     close: { usd: ['countedUsd', 'leftUsd'], khr: ['countedKhr', 'leftKhr'] },
     continue: { usd: ['countedUsd'], khr: ['countedKhr'] },
} as const
export type DrawerForm = keyof typeof AMOUNT_FIELDS

/**
 * The amounts the cashier must type (decided 2026-12-16): every one of a currency shown — never
 * left empty, even 0 is typed, so a forgotten field can't pass as 0
 */
export const requiredAmounts = (form: DrawerForm, on: DrawerCurrencies): string[] => [
     ...(on.usd ? AMOUNT_FIELDS[form].usd : []),
     ...(on.khr ? AMOUNT_FIELDS[form].khr : []),
]

const isBlank = (v: unknown) => v == null || (typeof v === 'string' && v.trim() === '')

/** `validate`, and each required amount left empty → `amountRequired` (the form and the action) */
export function validateDrawer<S extends z.ZodType>(
     schema: S,
     values: Record<string, unknown>,
     required: readonly string[],
): Validation<SchemaField<S>, BillingErrorCode, z.output<S>> {
     const result = validate(schema, values)
     const missing = required.filter((field) => isBlank(values[field])) as SchemaField<S>[]
     if (missing.length === 0) return result
     const fieldErrors: FieldErrors<SchemaField<S>, BillingErrorCode> = result.ok
          ? {}
          : { ...result.fieldErrors }
     for (const field of missing) fieldErrors[field] = 'amountRequired'
     return { ok: false, fieldErrors }
}
