/**
 * Stocktakes — Zod schemas shared by the forms and the server actions. Start: the location and a
 * note. Counts: the stocktake and its lines posted as two lists row by row (`countItem`,
 * `countQuantity`, in base units); an empty quantity = not counted yet.
 */
import { z } from 'zod'

import { optionalText, type SchemaField } from '@/shared/lib/validation'

import { STOCKTAKE_LIMITS } from '../collections/stocktakes/constants'
import { roundQty } from '../logic/stock'

/** Multi-value fields (read with formData.getAll) */
export const STOCKTAKE_COUNT_LIST_FIELDS = ['countItem', 'countQuantity'] as const

const list = z
     .union([z.array(z.string()), z.string()])
     .optional()
     .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]))

const id = z.coerce.number('required').int('required').positive('required')

export const startStocktakeSchema = z.object({
     location: id,
     note: optionalText(STOCKTAKE_LIMITS.note),
})

export type StartStocktakeField = SchemaField<typeof startStocktakeSchema>
export type StartStocktakeInput = z.output<typeof startStocktakeSchema>
export const START_STOCKTAKE_FIELDS: readonly StartStocktakeField[] = ['location', 'note']

export const stocktakeCountsSchema = z
     .object({
          id,
          countItem: list,
          countQuantity: list,
          /** Not posted: where the lines' errors are shown */
          lines: z.unknown().optional(),
     })
     .transform((v, ctx) => {
          const counts: { item: number; counted: number | null }[] = []
          for (let i = 0; i < v.countItem.length; i++) {
               const item = Number(v.countItem[i])
               const raw = (v.countQuantity[i] ?? '').replace(/,/g, '').trim()
               const counted = raw === '' ? null : Number(raw)
               if (
                    !Number.isInteger(item) ||
                    item <= 0 ||
                    (counted !== null &&
                         (!Number.isFinite(counted) ||
                              counted < 0 ||
                              counted > STOCKTAKE_LIMITS.quantityMax))
               ) {
                    ctx.addIssue({ code: 'custom', path: ['lines'], message: 'numberInvalid' })
                    return z.NEVER
               }
               counts.push({ item, counted: counted === null ? null : roundQty(counted) })
          }
          return { id: v.id, counts }
     })

export type StocktakeCountsField = SchemaField<typeof stocktakeCountsSchema>
export const STOCKTAKE_COUNTS_FIELDS: readonly StocktakeCountsField[] = ['lines']
