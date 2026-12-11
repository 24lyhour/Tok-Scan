/** Adjust stock — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { numberField, requiredText, type SchemaField } from '@/shared/lib/validation'

import { STOCK_MOVEMENT_LIMITS } from '../collections/stock-movements/constants'
import { ADJUST_MODES, type AdjustMode } from '../logic/stock'

const id = z.coerce.number('required').int('required').positive('required')

export const stockAdjustSchema = z
     .object({
          location: id,
          item: id,
          mode: z.enum(ADJUST_MODES as [AdjustMode, ...AdjustMode[]], 'required'),
          /** In the item's base unit; a count may be 0 (none left) */
          quantity: numberField('numberInvalid', 0, STOCK_MOVEMENT_LIMITS.quantityMax),
          reason: requiredText(STOCK_MOVEMENT_LIMITS.reason),
     })
     .superRefine((v, ctx) => {
          if (v.mode !== 'count' && v.quantity <= 0) {
               ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'numberInvalid' })
          }
     })

export type StockAdjustField = SchemaField<typeof stockAdjustSchema>
export type StockAdjustInput = z.output<typeof stockAdjustSchema>

/** Field order on screen (the first invalid one gets focus) */
export const STOCK_ADJUST_FIELDS: readonly StockAdjustField[] = [
     'location',
     'item',
     'mode',
     'quantity',
     'reason',
]
