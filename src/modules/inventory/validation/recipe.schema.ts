/**
 * A dish's recipe — Zod schema shared by the form and the server action. The form posts its lines
 * as two lists (`lineItem`, `lineQuantity`, row by row); empty rows are dropped.
 */
import { z } from 'zod'

import type { SchemaField } from '@/shared/lib/validation'

import { RECIPE_LIMITS } from '../collections/recipes/constants'
import { roundQty } from '../logic/stock'

/** Multi-value fields (read with formData.getAll) */
export const RECIPE_LIST_FIELDS = ['lineItem', 'lineQuantity'] as const

const list = z
     .union([z.array(z.string()), z.string()])
     .optional()
     .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]))

export const recipeSchema = z
     .object({
          product: z.coerce.number('required').int('required').positive('required'),
          lineItem: list,
          lineQuantity: list,
          /** Not posted: where the lines' errors are shown */
          lines: z.unknown().optional(),
     })
     .transform((v, ctx) => {
          const lines: { item: number; quantity: number }[] = []
          const rows = Math.max(v.lineItem.length, v.lineQuantity.length)
          for (let i = 0; i < rows; i++) {
               const rawItem = (v.lineItem[i] ?? '').trim()
               const rawQty = (v.lineQuantity[i] ?? '').replace(/,/g, '').trim()
               if (!rawItem && !rawQty) continue
               const item = Number(rawItem)
               const quantity = Number(rawQty)
               if (!rawItem || !Number.isInteger(item) || item <= 0) {
                    ctx.addIssue({ code: 'custom', path: ['lines'], message: 'required' })
                    return z.NEVER
               }
               if (
                    !rawQty ||
                    !Number.isFinite(quantity) ||
                    quantity <= 0 ||
                    quantity > RECIPE_LIMITS.quantityMax
               ) {
                    ctx.addIssue({ code: 'custom', path: ['lines'], message: 'numberInvalid' })
                    return z.NEVER
               }
               if (lines.some((l) => l.item === item)) {
                    ctx.addIssue({ code: 'custom', path: ['lines'], message: 'duplicate' })
                    return z.NEVER
               }
               lines.push({ item, quantity: roundQty(quantity) })
          }
          if (lines.length > RECIPE_LIMITS.lines) {
               ctx.addIssue({ code: 'custom', path: ['lines'], message: 'tooMany' })
               return z.NEVER
          }
          return { product: v.product, lines }
     })

export type RecipeField = SchemaField<typeof recipeSchema>
export type RecipeInput = z.output<typeof recipeSchema>

/** Field order on screen (the first invalid one gets focus) */
export const RECIPE_FIELDS: readonly RecipeField[] = ['lines']
