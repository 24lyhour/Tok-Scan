/**
 * Plan & billing inputs (browser + server): the plan an owner chooses, and tok-scan marking an
 * invoice paid in the console.
 */
import { z } from 'zod'

import { PLAN_PERIODS } from '@/modules/core'

import { PLAN_INVOICE_LIMITS, SELF_SERVE_PLANS } from '../collections/plan-invoices/constants'

export const planChoiceSchema = z.object({
     plan: z.enum(SELF_SERVE_PLANS, { message: 'planInvalid' }),
     period: z.enum(PLAN_PERIODS, { message: 'planInvalid' }),
})
export type PlanChoice = z.infer<typeof planChoiceSchema>

export const markPaidSchema = z.object({
     invoice: z.coerce.number().int().positive({ message: 'required' }),
     reference: z
          .string()
          .trim()
          .max(PLAN_INVOICE_LIMITS.reference, { message: 'tooLong' })
          .optional()
          .default(''),
})
export const MARK_PAID_FIELDS = ['reference'] as const
export type MarkPaidField = (typeof MARK_PAID_FIELDS)[number]
