/** Add / rename a menu category — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { toTranslatedText } from '@/shared/i18n/translated-text'
import { optionalText, requiredText, type SchemaField } from '@/shared/lib/validation'

import { CATEGORY_LIMITS } from '../collections/categories/constants'

export const categorySchema = z
     .object({
          nameEn: requiredText(CATEGORY_LIMITS.name),
          nameKm: optionalText(CATEGORY_LIMITS.name),
          nameZh: optionalText(CATEGORY_LIMITS.name),
     })
     .transform((v) => ({ name: toTranslatedText(v.nameEn, v.nameKm, v.nameZh) }))

export type CategoryField = SchemaField<typeof categorySchema>
export type CategoryInput = z.output<typeof categorySchema>

/** Field order on screen (the first invalid one gets focus) */
export const CATEGORY_FIELDS: readonly CategoryField[] = ['nameEn', 'nameKm', 'nameZh']
