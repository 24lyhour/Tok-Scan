/** Add / edit a dish — Zod schema shared by the form (drawer) and the server action. */
import { z } from 'zod'

import { toTranslatedText } from '@/shared/i18n/translated-text'
import {
     imageFileField,
     numberField,
     optionalText,
     requiredText,
     switchField,
     type SchemaField,
} from '@/shared/lib/validation'

import {
     OPTION_TYPES,
     PHOTO_TYPES,
     PRODUCT_BADGES,
     PRODUCT_LIMITS,
     toCents,
} from '../collections/products/constants'
import { optionalIdSchema } from './id.schema'

/** `{ en, km, zh }` typed in the options editor (sent as JSON) */
const translatedInput = (max: number) =>
     z
          .object({ en: requiredText(max), km: optionalText(max), zh: optionalText(max) })
          .transform((t) => toTranslatedText(t.en, t.km, t.zh))

/** Money in USD: "6.5", "1,200" → 6.5, 1200 (to the cent); blank or out of range → `code` */
const usd = (code: string, max: number) =>
     z.preprocess((v) => (v === '' ? undefined : v), numberField(code, 0, max)).transform(toCents)

const choiceSchema = z.object({
     name: translatedInput(PRODUCT_LIMITS.optionName),
     priceDelta: usd('priceInvalid', PRODUCT_LIMITS.priceDeltaMax),
})

const optionGroupSchema = z
     .object({
          name: translatedInput(PRODUCT_LIMITS.optionName),
          type: z.enum(OPTION_TYPES, 'optionsInvalid'),
          required: z.boolean().default(false),
          choices: z
               .array(choiceSchema)
               .min(1, 'optionsInvalid')
               .max(PRODUCT_LIMITS.choicesPerGroup, 'optionsInvalid'),
     })
     // "Must choose" only means something for pick-one groups
     .transform((g) => ({ ...g, required: g.type === 'single' && g.required }))

/**
 * Option groups arrive as ONE hidden JSON field (a form can only post flat strings); parsed here
 * so groups and choices get the same validation and types as normal fields.
 */
const optionGroupsField = z
     .string()
     .optional()
     .transform((raw, ctx) => {
          if (!raw) return []
          try {
               const parsed: unknown = JSON.parse(raw)
               return parsed
          } catch {
               ctx.issues.push({ code: 'custom', message: 'optionsInvalid', input: raw })
               return z.NEVER
          }
     })
     .pipe(z.array(optionGroupSchema).max(PRODUCT_LIMITS.optionGroups, 'optionsInvalid'))

/**
 * Prices per branch (decided 2026-12-07): ONE hidden JSON field, like the option groups. Each row:
 * the branch, its price ("" = the menu price) and sold out there.
 */
const branchPriceSchema = z.object({
     outlet: z.number().int().positive(),
     price: z.preprocess(
          (v) => (v === '' || v === null || v === undefined ? null : v),
          numberField('priceInvalid', 0, PRODUCT_LIMITS.priceMax).transform(toCents).nullable(),
     ),
     soldOut: z.boolean().default(false),
     /** Available in: the outlet sells this dish */
     sell: z.boolean().default(true),
})
const branchPricesField = z
     .string()
     .optional()
     .transform((raw, ctx) => {
          if (!raw) return []
          try {
               return JSON.parse(raw) as unknown
          } catch {
               ctx.issues.push({ code: 'custom', message: 'priceInvalid', input: raw })
               return z.NEVER
          }
     })
     .pipe(z.array(branchPriceSchema).max(100, 'priceInvalid'))

/** Optional photo (an empty file input = no new photo) */
const photoField = imageFileField({
     maxBytes: PRODUCT_LIMITS.photoBytes,
     types: PHOTO_TYPES,
     sizeCode: 'photoSize',
     typeCode: 'photoType',
})

export const dishSchema = z
     .object({
          nameEn: requiredText(PRODUCT_LIMITS.name),
          nameKm: optionalText(PRODUCT_LIMITS.name),
          nameZh: optionalText(PRODUCT_LIMITS.name),
          descriptionEn: optionalText(PRODUCT_LIMITS.description),
          descriptionKm: optionalText(PRODUCT_LIMITS.description),
          descriptionZh: optionalText(PRODUCT_LIMITS.description),
          category: z.coerce.number('required').int('required').positive('required'),
          price: usd('priceInvalid', PRODUCT_LIMITS.priceMax),
          badge: z.enum(PRODUCT_BADGES).catch('none'),
          prepMinutes: z.preprocess(
               (v) => (v === '' || v === undefined ? undefined : v),
               numberField('prepInvalid', 1, PRODUCT_LIMITS.prepMinutesMax).optional(),
          ),
          /** On = shown and orderable · off = Sold out */
          available: switchField(),
          /** On = hidden from guests (status "draft") */
          draft: switchField(),
          photo: photoField,
          /** A photo picked from the media library (instead of a new file) */
          photoId: optionalIdSchema,
          removePhoto: switchField(),
          optionGroups: optionGroupsField,
          branchPrices: branchPricesField,
     })
     .transform((v) => ({
          name: toTranslatedText(v.nameEn, v.nameKm, v.nameZh),
          description: toTranslatedText(v.descriptionEn, v.descriptionKm, v.descriptionZh),
          category: v.category,
          price: v.price,
          badge: v.badge,
          prepMinutes: v.prepMinutes ?? null,
          available: v.available,
          status: v.draft ? ('draft' as const) : ('active' as const),
          photo: v.photo,
          photoId: v.photoId ?? null,
          removePhoto: v.removePhoto,
          optionGroups: v.optionGroups,
          branchPrices: v.branchPrices,
     }))

export type DishField = SchemaField<typeof dishSchema>
export type DishInput = z.output<typeof dishSchema>

/** Field order on screen (the first invalid one gets focus) */
export const DISH_FIELDS: readonly DishField[] = [
     'photo',
     'nameEn',
     'nameKm',
     'nameZh',
     'category',
     'price',
     'descriptionEn',
     'descriptionKm',
     'descriptionZh',
     'badge',
     'prepMinutes',
     'optionGroups',
     'branchPrices',
]
