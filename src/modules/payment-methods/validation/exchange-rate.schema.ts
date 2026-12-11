/** Settings → Payments → Exchange rate — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import {
     RATE_ADJUST_LIMIT,
     RATE_MODES,
     RATE_ROUNDINGS,
     type RateRounding,
} from '@/modules/tenancy/rules'
import { dayAtRestaurant } from '@/shared/lib/time'
import { numberField } from '@/shared/lib/validation'

/** KHR per 1 USD: the same range as the branch setup (onboarding) */
export const EXCHANGE_RATE_LIMITS = { min: 1000, max: 10000 } as const

export const exchangeRateSchema = z.object({
     rate: numberField('rateRange', EXCHANGE_RATE_LIMITS.min, EXCHANGE_RATE_LIMITS.max).transform(
          Math.round,
     ),
     /** A scheduled rate: in use from 00:00 of this day at the restaurant (tomorrow or later). Empty = now */
     startsOn: z.preprocess(
          (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined),
          z
               .string()
               .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid')
               .refine((day) => day > dayAtRestaurant(), 'dateInvalid')
               .optional(),
     ),
})
/** The rate form (add / correct a rate) */
export const EXCHANGE_RATE_FIELDS = ['rate', 'startsOn'] as const
export type ExchangeRateField = (typeof EXCHANGE_RATE_FIELDS)[number]

/** Automatic or Manual (Automatic also posts its rounding and adjustment) */
export const rateModeSchema = z.object({ mode: z.enum(RATE_MODES) })

/** Automatic: round to the nearest 1 / 10 / 50 / 100 Riel, then add −500…500 (empty = 0) */
export const autoRateSchema = z.object({
     rounding: z.coerce
          .number('roundingInvalid')
          .refine((n) => RATE_ROUNDINGS.some((r) => r === n), 'roundingInvalid')
          .transform((n) => n as RateRounding),
     adjust: z.preprocess(
          // "−50" typed with a real minus sign, or "+50"
          (v) => (typeof v === 'string' ? v.replace(/[−–]/g, '-').replace(/^\+/, '').trim() : v),
          numberField('adjustRange', -RATE_ADJUST_LIMIT, RATE_ADJUST_LIMIT).transform(Math.round),
     ),
})
