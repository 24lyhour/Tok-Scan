/**
 * Settings → Guest menu: the menu's defaults — design (template), the language guests see first,
 * and Riel prices under USD. Zod schema shared by the form and the server action.
 */
import { z } from 'zod'

import { MENU_TEMPLATE_IDS } from '@/modules/templates/rules'
import { isLocale, type Locale } from '@/shared/i18n/locales'
import { type SchemaField, switchField } from '@/shared/lib/validation'

export const guestMenuSchema = z
     .object({
          template: z.enum(MENU_TEMPLATE_IDS, 'generic'),
          language: z.custom<Locale>(isLocale, 'generic'),
          /** On = show "≈ KHR 26,700" under each USD price */
          showKhr: switchField(),
     })
     .transform((v) => ({
          menuTemplate: v.template,
          menuLanguage: v.language,
          menuShowKhr: v.showKhr,
     }))

export type GuestMenuField = SchemaField<typeof guestMenuSchema>
export type GuestMenuInput = z.output<typeof guestMenuSchema>

/** Field order on screen (the first invalid one gets focus) */
export const GUEST_MENU_FIELDS: readonly GuestMenuField[] = ['template', 'language', 'showKhr']
