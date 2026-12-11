/** Settings → Payments → Taxes & charges — Zod schemas shared by the form and the server actions. */
import { z } from 'zod'

import { numberField } from '@/shared/lib/validation'

/**
 * The taxes a branch's bills carry (decided 2026-12-11): VAT and the service charge — each on or
 * off, with its %. Worked out subtotal → discount → service charge → VAT; Takeaway pays no service.
 */
export const TAX_KINDS = ['vat', 'service'] as const
export type TaxKind = (typeof TAX_KINDS)[number]

/** Where each one is stored on the branch (`outlets.taxes`) */
export const TAX_FIELDS = {
     vat: { enabled: 'vatEnabled', percent: 'vatPercent' },
     service: { enabled: 'serviceChargeEnabled', percent: 'serviceChargePercent' },
} as const

export const taxSwitchSchema = z.object({ kind: z.enum(TAX_KINDS), enabled: z.boolean() })

/** "10" / "7.5" → a % with at most 2 decimals, 0–100 */
export const taxPercentSchema = z.object({
     kind: z.enum(TAX_KINDS),
     percent: numberField('percentRange', 0, 100).transform((n) => Math.round(n * 100) / 100),
})
export const TAX_PERCENT_FIELDS = ['percent'] as const
export type TaxPercentField = (typeof TAX_PERCENT_FIELDS)[number]
