/** Edit one table (floor plan drawer) — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { numberField, optionalText, type SchemaField } from '@/shared/lib/validation'

import { TABLE_DEFAULTS, TABLE_LIMITS, TABLE_SHAPES } from '../collections/tables/constants'
import { menuChoice } from './menu.schema'
import { rotationField } from './position.schema'

export const tableSchema = z.object({
     /** Left empty, the table goes in "Indoor" */
     zone: optionalText(TABLE_LIMITS.zone).transform((zone) => zone || TABLE_DEFAULTS.zone),
     seats: numberField('seatsInvalid', 1, TABLE_LIMITS.seats).refine(
          Number.isInteger,
          'seatsInvalid',
     ),
     shape: z.enum(TABLE_SHAPES, 'required'),
     /** Which way it faces on the floor plan */
     rotation: rotationField,
     /** The menu guests at this table see; '' = Auto (the menu on now) */
     menu: menuChoice,
})

export type TableField = SchemaField<typeof tableSchema>
export type TableInput = z.output<typeof tableSchema>

/** Field order on screen (the first invalid one gets focus) */
export const TABLE_FIELDS: readonly TableField[] = ['zone', 'seats', 'shape', 'rotation', 'menu']
