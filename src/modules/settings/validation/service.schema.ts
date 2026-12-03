/**
 * Settings → Kitchen & service: does this branch send orders to the Kitchen Display? Off =
 * counter service (coffee shop, bakery). Zod schema shared by the form and the server action.
 */
import { z } from 'zod'

import { type SchemaField, switchField } from '@/shared/lib/validation'

export const serviceSchema = z.object({
     /** On = orders go to the Kitchen Display; off = staff orders are served at once */
     kitchenDisplay: switchField(),
})

export type ServiceField = SchemaField<typeof serviceSchema>

/** Field order on screen (the first invalid one gets focus) */
export const SERVICE_FIELDS: readonly ServiceField[] = ['kitchenDisplay']
