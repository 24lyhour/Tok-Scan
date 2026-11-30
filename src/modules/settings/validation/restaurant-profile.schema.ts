/**
 * Settings → Restaurant profile: what is the same for the whole organization (every branch) —
 * logo, cover photo, description and social links. Guests see it on the menu. Zod schema shared
 * by the form and the server action; limits and the social-link rule come from tenancy.
 */
import { z } from 'zod'

import { isSocialLink, ORGANIZATION_LIMITS } from '@/modules/tenancy/rules'
import { toTranslatedText } from '@/shared/i18n/translated-text'
import {
     imageFileField,
     optionalText,
     switchField,
     type SchemaField,
} from '@/shared/lib/validation'

/** Logo and cover: JPG / PNG / WebP up to 2 MB (same as dish photos) */
export const PROFILE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
const image = imageFileField({
     maxBytes: 2 * 1024 * 1024,
     types: PROFILE_IMAGE_TYPES,
     sizeCode: 'photoSize',
     typeCode: 'photoType',
})

/** A media library photo id; blank = none */
const libraryId = z.preprocess(
     (v) => (v === '' || v == null ? undefined : v),
     z.coerce.number().int().positive().optional(),
)

const description = optionalText(ORGANIZATION_LIMITS.description)
const social = optionalText(ORGANIZATION_LIMITS.social).refine(isSocialLink, 'linkInvalid')

export const restaurantProfileSchema = z
     .object({
          logo: image,
          /** Picked from the media library (instead of a new file) */
          logoId: libraryId,
          removeLogo: switchField(),
          cover: image,
          coverId: libraryId,
          removeCover: switchField(),
          descriptionEn: description,
          descriptionKm: description,
          descriptionZh: description,
          facebook: social,
          instagram: social,
          tiktok: social,
          telegram: social,
     })
     .transform((v) => ({
          description: toTranslatedText(v.descriptionEn, v.descriptionKm, v.descriptionZh),
          social: {
               facebook: v.facebook,
               instagram: v.instagram,
               tiktok: v.tiktok,
               telegram: v.telegram,
          },
          logo: v.logo,
          logoId: v.logoId ?? null,
          removeLogo: v.removeLogo,
          cover: v.cover,
          coverId: v.coverId ?? null,
          removeCover: v.removeCover,
     }))

export type RestaurantProfileField = SchemaField<typeof restaurantProfileSchema>
export type RestaurantProfileInput = z.output<typeof restaurantProfileSchema>

/** Field order on screen (the first invalid one gets focus) */
export const RESTAURANT_PROFILE_FIELDS: readonly RestaurantProfileField[] = [
     'logo',
     'cover',
     'descriptionEn',
     'descriptionKm',
     'descriptionZh',
     'facebook',
     'instagram',
     'tiktok',
     'telegram',
]
