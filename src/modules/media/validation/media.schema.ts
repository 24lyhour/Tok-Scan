/** Media library — Zod schemas for listing (search + page) and uploading one photo. */
import { z } from 'zod'

import { imageFileField, optionalText } from '@/shared/lib/validation'

/** Photos in the library: JPG / PNG / WebP up to 2 MB (the same as dish photos, logos, covers) */
export const MEDIA_LIMITS = {
     bytes: 2 * 1024 * 1024,
     types: ['image/jpeg', 'image/png', 'image/webp'],
     perPage: 24,
} as const

export const mediaQuerySchema = z.object({
     q: optionalText(80),
     page: z.coerce.number().int().min(1).max(500).catch(1),
})

export const mediaUploadSchema = z.object({
     file: imageFileField({
          maxBytes: MEDIA_LIMITS.bytes,
          types: MEDIA_LIMITS.types,
          sizeCode: 'photoSize',
          typeCode: 'photoType',
     }).refine((file) => file !== undefined, 'photoType'),
})

/** "Fish-Amok_2.jpg" → "Fish Amok 2" (the photo's alt text until someone edits it) */
export const altFromFilename = (name: string) =>
     name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim()
          .slice(0, 120) || 'Photo'
