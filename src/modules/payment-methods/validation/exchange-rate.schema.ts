/** Settings → Payments → Exchange rate — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { numberField } from '@/shared/lib/validation'

/** KHR per 1 USD: the same range as the branch setup (onboarding) */
export const EXCHANGE_RATE_LIMITS = { min: 1000, max: 10000 } as const

export const exchangeRateSchema = z.object({
     rate: numberField('rateRange', EXCHANGE_RATE_LIMITS.min, EXCHANGE_RATE_LIMITS.max).transform(
          Math.round,
     ),
})
