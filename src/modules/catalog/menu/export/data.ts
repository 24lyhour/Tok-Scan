import 'server-only'

import { relationId } from '@/shared/lib/payload'

import type { MenuContext } from '../../server/context'
import type { ExportRow } from '../import/file'

/** A dish photo to put in the export's .zip: its path there and where the browser fetches it */
export type ExportPhoto = { path: string; url: string }

/** "Fish Amok (1).JPG" → "fish-amok-1.jpg": safe in any zip tool and file system */
const safeName = (name: string) =>
     name
          .toLowerCase()
          .replace(/[^a-z0-9.]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(-80) || 'photo.jpg'

/**
 * Every dish of the restaurant in menu order (categories, then dishes) as Export rows — the Import
 * template's columns, with the photo as `photos/<dish id>-<file name>` — and those photos. The
 * Excel route and the photo list both read it, so the paths always match.
 */
export async function loadMenuExport({
     payload,
     user,
     organization,
}: Pick<MenuContext, 'payload' | 'user' | 'organization'>): Promise<{
     rows: ExportRow[]
     photos: ExportPhoto[]
}> {
     const read = { depth: 0, pagination: false, user, overrideAccess: false } as const
     const where = { tenant: { equals: organization.id } }
     const [categories, products] = await Promise.all([
          payload.find({
               collection: 'categories',
               where,
               sort: 'sortOrder',
               select: { name: true },
               ...read,
          }),
          payload.find({
               collection: 'products',
               where,
               sort: 'sortOrder',
               select: {
                    name: true,
                    description: true,
                    category: true,
                    price: true,
                    prepMinutes: true,
                    photo: true,
               },
               ...read,
          }),
     ])
     const photoIds = [...new Set(products.docs.flatMap((p) => relationId(p.photo) ?? []))]
     const media = photoIds.length
          ? await payload.find({
                 collection: 'media',
                 where: { ...where, id: { in: photoIds } },
                 select: { url: true, filename: true },
                 ...read,
            })
          : { docs: [] }
     const mediaOf = new Map(media.docs.map((m) => [m.id, m]))
     const order = new Map(categories.docs.map((c, i) => [c.id, i]))
     const nameOf = new Map(categories.docs.map((c) => [c.id, c.name.en]))
     const rank = (id: number | null | undefined) =>
          id == null ? Infinity : (order.get(id) ?? Infinity)

     const photos: ExportPhoto[] = []
     const rows: ExportRow[] = products.docs
          .map((p) => ({ p, category: relationId(p.category) }))
          .sort((a, b) => rank(a.category) - rank(b.category))
          .map(({ p, category }) => {
               const file = mediaOf.get(relationId(p.photo) ?? -1)
               const path =
                    file?.url && file.filename ? `photos/${p.id}-${safeName(file.filename)}` : ''
               if (path && file?.url) photos.push({ path, url: file.url })
               return {
                    category: (category != null && nameOf.get(category)) || '',
                    nameEn: p.name.en,
                    nameKm: p.name.km ?? '',
                    nameZh: p.name.zh ?? '',
                    price: p.price,
                    descriptionEn: p.description?.en ?? '',
                    descriptionKm: p.description?.km ?? '',
                    descriptionZh: p.description?.zh ?? '',
                    prepMinutes: p.prepMinutes ?? null,
                    photo: path,
               }
          })
     return { rows, photos }
}
