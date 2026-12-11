/** Add / rename a stock group — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { toTranslatedText } from '@/shared/i18n/translated-text'
import { numberField, optionalText, requiredText, type SchemaField } from '@/shared/lib/validation'

import { STOCK_GROUP_LIMITS } from '../collections/stock-groups/constants'

export const stockGroupSchema = z
     .object({
          nameEn: requiredText(STOCK_GROUP_LIMITS.name),
          nameKm: optionalText(STOCK_GROUP_LIMITS.name),
          nameZh: optionalText(STOCK_GROUP_LIMITS.name),
          /** Order on screen; empty = 0 */
          sortOrder: z.preprocess(
               (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
               numberField('numberInvalid', 0, 999).optional(),
          ),
     })
     .transform((v) => ({
          name: toTranslatedText(v.nameEn, v.nameKm, v.nameZh),
          sortOrder: Math.round(v.sortOrder ?? 0),
     }))

export type StockGroupField = SchemaField<typeof stockGroupSchema>
export type StockGroupInput = z.output<typeof stockGroupSchema>

/** Field order on screen (the first invalid one gets focus) */
export const STOCK_GROUP_FIELDS: readonly StockGroupField[] = [
     'nameEn',
     'nameKm',
     'nameZh',
     'sortOrder',
]
