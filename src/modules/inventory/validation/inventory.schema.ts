/** Add a inventory — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { requiredText, type SchemaField } from '@/shared/lib/validation'

import { INVENTORY_LIMITS } from '../collections/inventories/constants'

export const inventorySchema = z.object({
     name: requiredText(INVENTORY_LIMITS.name),
})

export type InventoryField = SchemaField<typeof inventorySchema>
export type InventoryInput = z.output<typeof inventorySchema>

/** Field order on screen (the first invalid one gets focus) */
export const INVENTORY_FIELDS: readonly InventoryField[] = ['name']
