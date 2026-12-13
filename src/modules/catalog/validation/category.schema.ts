/** Add / rename a menu category — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { toTranslatedText } from '@/shared/i18n/translated-text'
import {
     idListField,
     optionalText,
     requiredText,
     switchField,
     type SchemaField,
} from '@/shared/lib/validation'

import { CATEGORY_LIMITS } from '../collections/categories/constants'
import { idSchema } from './id.schema'

export const categorySchema = z
     .object({
          nameEn: requiredText(CATEGORY_LIMITS.name),
          nameKm: optionalText(CATEGORY_LIMITS.name),
          nameZh: optionalText(CATEGORY_LIMITS.name),
          /** The menus this category is in; none = every menu */
          menus: z.array(idSchema).default([]),
          /** On = hidden from guests (status "hidden") */
          hidden: switchField(),
          /** Available in: the outlets that have it (not posted = leave as it is) */
          outlets: idListField('outletInvalid'),
     })
     .transform((v) => ({
          name: toTranslatedText(v.nameEn, v.nameKm, v.nameZh),
          menus: v.menus,
          status: v.hidden ? ('hidden' as const) : ('active' as const),
          outlets: v.outlets,
     }))

export type CategoryField = SchemaField<typeof categorySchema>
export type CategoryInput = z.output<typeof categorySchema>

/** Field order on screen (the first invalid one gets focus) */
export const CATEGORY_FIELDS: readonly CategoryField[] = [
     'nameEn',
     'nameKm',
     'nameZh',
     'menus',
     'outlets',
]

/** Multi-value fields (read with formData.getAll) */
export const CATEGORY_LIST_FIELDS = ['menus'] as const
