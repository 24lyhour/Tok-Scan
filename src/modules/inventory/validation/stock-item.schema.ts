/** Add / edit a stock item — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { toTranslatedText } from '@/shared/i18n/translated-text'
import {
     idListField,
     numberField,
     optionalText,
     requiredText,
     type SchemaField,
} from '@/shared/lib/validation'

import { STOCK_ITEM_LIMITS, STOCK_UNITS } from '../collections/stock-items/constants'

/** Empty → null; else a number in range (or `numberInvalid`) */
const optionalNumber = (max: number) =>
     z.preprocess(
          (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
          numberField('numberInvalid', 0, max).optional(),
     )

export const stockItemSchema = z
     .object({
          nameEn: requiredText(STOCK_ITEM_LIMITS.name),
          nameKm: optionalText(STOCK_ITEM_LIMITS.name),
          nameZh: optionalText(STOCK_ITEM_LIMITS.name),
          sku: optionalText(STOCK_ITEM_LIMITS.sku),
          /** One of the restaurant's groups (the server checks it is theirs); empty = no group */
          group: z.preprocess(
               (v) => (v === '' || v === null ? undefined : v),
               z.coerce.number('required').int('required').positive('required').optional(),
          ),
          baseUnit: z.enum(STOCK_UNITS, 'required'),
          buyUnit: optionalText(STOCK_ITEM_LIMITS.buyUnit),
          /** Base units per buying unit; empty = 1 (bought in the base unit) */
          buyFactor: optionalNumber(STOCK_ITEM_LIMITS.buyFactorMax).refine(
               (v) => v === undefined || v > 0,
               'numberInvalid',
          ),
          /** USD for one buying unit — the starting cost, until goods received set it */
          cost: optionalNumber(STOCK_ITEM_LIMITS.costMax),
          minLevel: optionalNumber(STOCK_ITEM_LIMITS.minLevelMax),
          /** Available in: the outlets that keep it (not posted = leave as it is) */
          outlets: idListField('outletInvalid'),
     })
     .transform((v) => {
          const buyFactor = v.buyUnit ? (v.buyFactor ?? 1) : 1
          return {
               name: toTranslatedText(v.nameEn, v.nameKm, v.nameZh),
               sku: v.sku || null,
               group: v.group ?? null,
               baseUnit: v.baseUnit,
               buyUnit: v.buyUnit || null,
               buyFactor,
               /** USD per base unit; undefined = keep what the item has */
               averageCost: v.cost === undefined ? undefined : roundCost(v.cost / buyFactor),
               minLevel: v.minLevel ?? null,
               outlets: v.outlets,
          }
     })

/** Unit costs keep 6 decimals (a gram of rice costs fractions of a cent) */
const roundCost = (v: number) => Math.round(v * 1e6) / 1e6

export type StockItemField = SchemaField<typeof stockItemSchema>
export type StockItemInput = z.output<typeof stockItemSchema>

/** Field order on screen (the first invalid one gets focus) */
export const STOCK_ITEM_FIELDS: readonly StockItemField[] = [
     'nameEn',
     'nameKm',
     'nameZh',
     'sku',
     'group',
     'baseUnit',
     'buyUnit',
     'buyFactor',
     'cost',
     'minLevel',
     'outlets',
]
