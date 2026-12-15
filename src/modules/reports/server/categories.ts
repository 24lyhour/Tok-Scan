import 'server-only'

import type { Payload } from 'payload'

import type { Locale } from '@/shared/i18n/locales'
import { pickText } from '@/shared/i18n/translated-text'
import { relationId } from '@/shared/lib/payload'

/**
 * Each product's category (key + name in the reader's language), read as the signed-in user
 * (null: as tok-scan itself, for the daily summary — products are found by id). Products deleted
 * since have none.
 */
export async function categoriesOf(
     payload: Payload,
     user: ({ id: number; collection: 'users' } & object) | null,
     productIds: readonly number[],
     locale: Locale,
): Promise<Map<number, { key: string; name: string }>> {
     const read = user
          ? ({ depth: 0, pagination: false, user, overrideAccess: false } as const)
          : ({ depth: 0, pagination: false, overrideAccess: true } as const)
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
