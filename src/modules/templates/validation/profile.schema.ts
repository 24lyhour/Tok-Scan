/**
 * Menu design → Profile: this branch's info on the guest menu — phone, address, opening hours and
 * Wi-Fi. (Logo, cover, description and social links are the organization's: Settings →
 * Restaurant profile.) Zod schema shared by the form and the server action; rules from tenancy.
 */
import { z } from 'zod'

import { normalizeCambodianPhone, openingHoursFields, OUTLET_LIMITS } from '@/modules/tenancy/rules'
import { optionalText, switchField, type SchemaField } from '@/shared/lib/validation'

/** Optional Cambodian phone ("012 345 678" → "+85512345678"); blank = no phone */
const phone = optionalText(20).transform((raw, ctx) => {
     if (!raw) return ''
     const normalized = normalizeCambodianPhone(raw)
     if (!normalized) ctx.issues.push({ code: 'custom', message: 'phoneInvalid', input: raw })
     return normalized ?? raw
})

export const profileSchema = z
     .object({
          phone,
          address: optionalText(OUTLET_LIMITS.address),
          ...openingHoursFields,
          wifiName: optionalText(OUTLET_LIMITS.wifiName),
          wifiPassword: optionalText(OUTLET_LIMITS.wifiPassword),
          /** On = guests see the Wi-Fi on the menu */
          wifiShow: switchField(),
     })
     .transform((v) => ({
          phone: v.phone,
          address: v.address,
          openingHours: { days: v.days, opens: v.opens, closes: v.closes },
          wifi: { name: v.wifiName, password: v.wifiPassword, showOnMenu: v.wifiShow },
     }))

export type ProfileField = SchemaField<typeof profileSchema>
export type ProfileInput = z.output<typeof profileSchema>

/** Field order on screen (the first invalid one gets focus) */
export const PROFILE_FIELDS: readonly ProfileField[] = [
     'phone',
     'address',
     'days',
     'opens',
     'closes',
     'wifiName',
     'wifiPassword',
]

/** Multi-value fields (read with formData.getAll) */
export const PROFILE_LIST_FIELDS = ['days'] as const
