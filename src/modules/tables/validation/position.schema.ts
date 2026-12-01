/**
 * A table moved on the floor plan (dragged, arrow keys, turned): which table, where its box now
 * stands (floor units) and which way it faces.
 */
import { z } from 'zod'

import { FLOOR, isSeatRotation, type TableRotation } from '../collections/tables/constants'

export const idSchema = z.coerce.number().int().positive()

/** 0 · 90 · 180 · 270 (a form sends "90") */
export const rotationField = z.coerce
     .number('required')
     .refine((v): v is TableRotation => isSeatRotation(v), 'required')

export const positionSchema = z.object({
     id: idSchema,
     x: z.number().finite().min(0).max(FLOOR.width),
     y: z.number().finite().min(0).max(FLOOR.height),
     rotation: rotationField,
})

export type PositionInput = z.output<typeof positionSchema>
