/** Discount, void and refund forms (Module 3 spec §5) — shared by the forms and the actions. */
import { z } from 'zod'

import { numberField, optionalText, requiredText, type SchemaField } from '@/shared/lib/validation'

import { DISCOUNT_LIMITS } from '../collections/discounts/constants'
import { REFUND_LIMITS, REFUND_REASONS } from '../collections/refunds/constants'

/** The approver's PIN (🛡): 4 digits, or empty where none is needed (the owner) */
const pinField = z
     .string()
     .trim()
     .optional()
     .transform((s) => s ?? '')
     .refine((s) => s === '' || /^\d{4}$/.test(s), 'pinWrong')

const VOID_REASON_MAX = 120

export const discountSchema = z.object({
     percent: numberField('discountInvalid', 0, DISCOUNT_LIMITS.max).refine(
          (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
          'discountInvalid',
     ),
     reason: requiredText(DISCOUNT_LIMITS.reason),
     pin: pinField,
})
export type DiscountField = SchemaField<typeof discountSchema>
export const DISCOUNT_FIELDS: readonly DiscountField[] = ['percent', 'reason', 'pin']

export const voidSchema = z.object({
     reason: requiredText(VOID_REASON_MAX),
     pin: pinField,
})
export type VoidField = SchemaField<typeof voidSchema>
export const VOID_FIELDS: readonly VoidField[] = ['reason', 'pin']

export const refundSchema = z.object({
     amount: numberField('amountInvalid', 0.01, 100_000).refine(
          (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
          'amountInvalid',
     ),
     reason: z.enum(REFUND_REASONS, 'required'),
     note: optionalText(REFUND_LIMITS.note),
     pin: pinField,
})
export type RefundField = SchemaField<typeof refundSchema>
export const REFUND_FIELDS: readonly RefundField[] = ['amount', 'reason', 'note', 'pin']

/** POS Edit / Cancel before the charge: a reason (required when the kitchen started on it) */
export const changeBillSchema = z.object({
     reason: optionalText(VOID_REASON_MAX),
     pin: pinField,
})
export type ChangeBillField = SchemaField<typeof changeBillSchema>
export const CHANGE_BILL_FIELDS: readonly ChangeBillField[] = ['reason', 'pin']

/** The editor's new quantities: each line as it saw it, and what it should be */
export const editLinesSchema = z
     .array(
          z.object({
               key: z.string().min(1).max(2000),
               quantity: z.number().int().min(0).max(1000),
          }),
     )
     .min(1)
     .max(100)
