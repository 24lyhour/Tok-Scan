import type { Payload, TypedUser } from 'payload'

import { relationId } from '@/shared/lib/payload'

/**
 * Store an uploaded image in `media` for one organization (logos, covers, dish photos) — the ONE
 * upload path, written as the signed-in user so the media access rules apply. Returns the id.
 * Backend only (exported from core/payload, which browser code never imports); no 'server-only'
 * guard because Payload's CLI and tests load this entry outside Next.js.
 */
export async function uploadMedia(
     payload: Payload,
     { file, alt, tenant, user }: { file: File; alt: string; tenant: number; user: TypedUser },
): Promise<number> {
     const media = await payload.create({
          collection: 'media',
          data: { alt, tenant },
          file: {
               data: Buffer.from(await file.arrayBuffer()),
               mimetype: file.type,
               name: file.name,
               size: file.size,
          },
          user,
          overrideAccess: false,
     })
     return media.id
}

/**
 * A photo picked from the media library: its id if it is this organization's own image, else
 * null (media files are public to read, so an id alone must never be trusted).
 */
export async function ownMediaId(
     payload: Payload,
     id: number,
     tenant: number,
): Promise<number | null> {
     const media = await payload
          .findByID({ collection: 'media', id, depth: 0, overrideAccess: true })
          .catch(() => null)
     return media && relationId(media.tenant) === tenant && media.mimeType?.startsWith('image/')
          ? media.id
          : null
}
