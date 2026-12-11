/** Add / edit a stock location — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { requiredText, switchField, type SchemaField } from '@/shared/lib/validation'

import {
     STOCK_LOCATION_KINDS,
     STOCK_LOCATION_LIMITS,
} from '../collections/stock-locations/constants'

export const stockLocationSchema = z.object({
     name: requiredText(STOCK_LOCATION_LIMITS.name),
     kind: z.enum(STOCK_LOCATION_KINDS, 'required'),
     /** Sold dishes take their recipe from here (one per branch) */
     salesDefault: switchField(),
})

export type StockLocationField = SchemaField<typeof stockLocationSchema>
export type StockLocationInput = z.output<typeof stockLocationSchema>

/** Field order on screen (the first invalid one gets focus) */
export const STOCK_LOCATION_FIELDS: readonly StockLocationField[] = ['name', 'kind', 'salesDefault']
