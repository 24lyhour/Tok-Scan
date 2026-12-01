/**
 * A table's menu (Module 10 + 8). The QR code never changes: the menu is saved on the table, and
 * the guest page reads it when the code is scanned. null = "Auto": the menu on now (schedule).
 */
import { z } from 'zod'

import { TABLE_LIMITS } from '../collections/tables/constants'
import { idSchema } from './position.schema'

/** A menu chosen in a dropdown: '' (Auto) → null */
export const menuChoice = z.preprocess(
     (v) => (v === '' || v === undefined ? null : v),
     z.coerce.number('menuInvalid').int('menuInvalid').positive('menuInvalid').nullable(),
)

/** "Assign menu": one table (its QR card) or many (ticked cards / a whole zone) */
export const assignMenuSchema = z.object({
     tableIds: z.array(idSchema).min(1).max(TABLE_LIMITS.perOutlet),
     menu: menuChoice,
})

export type AssignMenuInput = z.output<typeof assignMenuSchema>
