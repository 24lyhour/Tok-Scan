/** The cash drawer forms (Module 3 spec §4) — shared by the forms and the server actions. */
import { z } from 'zod'

import { numberField, optionalText, requiredText, type SchemaField } from '@/shared/lib/validation'

import { DRAWER_LIMITS } from '../collections/cash-drawers/constants'
import { MOVEMENT_KINDS, MOVEMENT_LIMITS } from '../collections/cash-movements/constants'

/** USD with at most 2 decimals */
const usd = (min: number) =>
     numberField('amountInvalid', min, DRAWER_LIMITS.amount).refine(
          (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
          'amountInvalid',
     )

/** Open drawer: the cash it starts with (may be 0) */
export const openDrawerSchema = z.object({ float: usd(0) })
export type OpenDrawerField = SchemaField<typeof openDrawerSchema>
export const OPEN_DRAWER_FIELDS: readonly OpenDrawerField[] = ['float']

/** Pay in / pay out */
export const movementSchema = z.object({
     kind: z.enum(MOVEMENT_KINDS, 'required'),
     amount: usd(0.01),
     reason: requiredText(MOVEMENT_LIMITS.reason),
})
export type MovementField = SchemaField<typeof movementSchema>
export const MOVEMENT_FIELDS: readonly MovementField[] = ['kind', 'amount', 'reason']

/** Close drawer: the cash counted, in dollars and in Riel; a note (required when it doesn't match) */
export const closeDrawerSchema = z.object({
     countedUsd: usd(0),
     countedKhr: numberField('amountInvalid', 0, DRAWER_LIMITS.riel).refine(
          Number.isInteger,
          'amountInvalid',
     ),
     note: optionalText(DRAWER_LIMITS.note),
})
export type CloseDrawerField = SchemaField<typeof closeDrawerSchema>
export const CLOSE_DRAWER_FIELDS: readonly CloseDrawerField[] = ['countedUsd', 'countedKhr', 'note']
