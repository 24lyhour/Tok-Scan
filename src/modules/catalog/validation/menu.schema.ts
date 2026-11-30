/** Add / edit a menu (name + schedule) — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { WEEKDAYS } from '@/modules/tenancy/rules'
import { toTranslatedText } from '@/shared/i18n/translated-text'
import { TIME_PATTERN } from '@/shared/lib/time'
import { optionalText, requiredText, switchField, type SchemaField } from '@/shared/lib/validation'

import { MENU_FIELD_LIMITS, MENU_SCHEDULES } from '../collections/menus/constants'
import { idSchema } from './id.schema'

export const menuSchema = z
     .object({
          nameEn: requiredText(MENU_FIELD_LIMITS.name),
          nameKm: optionalText(MENU_FIELD_LIMITS.name),
          nameZh: optionalText(MENU_FIELD_LIMITS.name),
          schedule: z.enum(MENU_SCHEDULES, 'generic'),
          days: z.array(z.enum(WEEKDAYS, 'days')).default([]),
          opens: optionalText(5),
          closes: optionalText(5),
          /** On = shown when no schedule matches */
          isDefault: switchField(),
          /** "Categories in this menu" (ticked) */
          categories: z.array(idSchema).default([]),
          /** Dining tables that always show this menu */
          tables: z.array(idSchema).default([]),
     })
     .superRefine((v, ctx) => {
          if (v.schedule !== 'timed') return
          if (v.days.length === 0) ctx.addIssue({ code: 'custom', message: 'days', path: ['days'] })
          if (!TIME_PATTERN.test(v.opens))
               ctx.addIssue({ code: 'custom', message: 'time', path: ['opens'] })
          if (!TIME_PATTERN.test(v.closes) || v.closes === v.opens)
               ctx.addIssue({ code: 'custom', message: 'time', path: ['closes'] })
     })
     .transform((v) => {
          const timed = v.schedule === 'timed'
          return {
               /** The menu record */
               menu: {
                    name: toTranslatedText(v.nameEn, v.nameKm, v.nameZh),
                    schedule: {
                         type: v.schedule,
                         days: timed ? v.days : [],
                         opens: timed ? v.opens : null,
                         closes: timed ? v.closes : null,
                    },
                    isDefault: v.isDefault,
               },
               categories: v.categories,
               tables: v.tables,
          }
     })

export type MenuField = SchemaField<typeof menuSchema>
export type MenuInput = z.output<typeof menuSchema>

/** Field order on screen (the first invalid one gets focus) */
export const MENU_FIELDS: readonly MenuField[] = [
     'nameEn',
     'nameKm',
     'nameZh',
     'schedule',
     'days',
     'opens',
     'closes',
     'categories',
     'tables',
]

/** Multi-value fields (read with formData.getAll) */
export const MENU_LIST_FIELDS = ['days', 'categories', 'tables'] as const
