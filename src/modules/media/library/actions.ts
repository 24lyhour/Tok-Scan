'use server'

import type { Where } from 'payload'

import { uploadMedia } from '@/modules/core/payload'
import { getWritableOrgContext } from '@/modules/tenancy'
import type { MediaItem, MediaPage, MediaUploadResult } from '@/shared/components/media-library'

import { validate } from '../validation/errors'
import {
     altFromFilename,
     MEDIA_LIMITS,
     mediaQuerySchema,
     mediaUploadSchema,
} from '../validation/media.schema'

const toItem = (doc: { id: number; url?: string | null; alt: string; filename?: string | null }) =>
     doc.url ? [{ id: doc.id, url: doc.url, alt: doc.alt, filename: doc.filename ?? '' }] : []

/** The restaurant's photos, newest first (search by name), 24 per page. Any member may look. */
export async function listMediaLibrary(input: { q: string; page: number }): Promise<MediaPage> {
     const { payload, organization } = await getWritableOrgContext()
     const query = mediaQuerySchema.safeParse(input)
     if (!query.success) return { items: [], hasMore: false }
     const { q, page } = query.data
     const filters: Where[] = [
          { tenant: { equals: organization.id } },
          { mimeType: { like: 'image/' } },
     ]
     if (q) filters.push({ or: [{ alt: { like: q } }, { filename: { like: q } }] })
     const result = await payload.find({
          collection: 'media',
          where: { and: filters },
          sort: '-createdAt',
          limit: MEDIA_LIMITS.perPage,
          page,
          depth: 0,
          overrideAccess: true,
     })
     const items: MediaItem[] = result.docs.flatMap(toItem)
     return { items, hasMore: result.hasNextPage }
}

/** Upload one photo to the library. Owner / admin only, written with the access rules on. */
export async function uploadToMediaLibrary(data: FormData): Promise<MediaUploadResult> {
     const { payload, user, organization, canEdit } = await getWritableOrgContext()
     if (!canEdit) return { ok: false, error: 'generic' }
     const result = validate(mediaUploadSchema, { file: data.get('file') })
     if (!result.ok) return { ok: false, error: result.fieldErrors.file ?? 'generic' }
     const file = result.data.file
     if (!file) return { ok: false, error: 'photoType' }
     try {
          const id = await uploadMedia(payload, {
               file,
               alt: altFromFilename(file.name),
               tenant: organization.id,
               user,
          })
          const doc = await payload.findByID({
               collection: 'media',
               id,
               depth: 0,
               overrideAccess: true,
          })
          const [item] = toItem(doc)
          return item ? { ok: true, item } : { ok: false, error: 'generic' }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Media library: upload failed' })
          return { ok: false, error: 'generic' }
     }
}
