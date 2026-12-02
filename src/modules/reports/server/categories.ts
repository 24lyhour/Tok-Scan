import 'server-only'

import type { Payload } from 'payload'

import type { Locale } from '@/shared/i18n/locales'
import { pickText } from '@/shared/i18n/translated-text'
import { relationId } from '@/shared/lib/payload'

/**
 * Each product's category (key + name in the reader's language), read as the signed-in user.
 * Products deleted since have none.
 */
export async function categoriesOf(
     payload: Payload,
     user: { id: number; collection: 'users' } & object,
     productIds: readonly number[],
     locale: Locale,
): Promise<Map<number, { key: string; name: string }>> {
     const read = { depth: 0, pagination: false, user, overrideAccess: false } as const
     const ids = [...new Set(productIds)]
     const products = ids.length
          ? (
                 await payload.find({
                      collection: 'products',
                      where: { id: { in: ids } },
                      select: { category: true },
                      ...read,
                 })
            ).docs
          : []
     const categoryIds = [...new Set(products.flatMap((p) => relationId(p.category) ?? []))]
     const categories = categoryIds.length
          ? (
                 await payload.find({
                      collection: 'categories',
                      where: { id: { in: categoryIds } },
                      select: { name: true },
                      ...read,
                 })
            ).docs
          : []
     const names = new Map(categories.map((c) => [c.id, pickText(c.name, locale)]))
     return new Map(
          products.flatMap((p) => {
               const id = relationId(p.category)
               const name = id ? names.get(id) : undefined
               return id && name !== undefined ? [[p.id, { key: `c${id}`, name }] as const] : []
          }),
     )
}
