/** A table dragged on the floor plan: which table and where it now stands (floor units). */
import { z } from 'zod'

import { FLOOR } from '../collections/tables/constants'

export const idSchema = z.coerce.number().int().positive()

export const positionSchema = z.object({
     id: idSchema,
     x: z.number().finite().min(0).max(FLOOR.width),
     y: z.number().finite().min(0).max(FLOOR.height),
})

export type PositionInput = z.output<typeof positionSchema>
