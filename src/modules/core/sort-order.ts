import type { CollectionBeforeChangeHook, CollectionSlug, DataFromCollectionSlug } from 'payload'

import { relationId } from '@/shared/lib/payload'

/** Collections whose rows have a `sortOrder` (e.g. menu categories and dishes) */
type SortableSlug = {
     [S in CollectionSlug]: DataFromCollectionSlug<S> extends { sortOrder?: number | null }
          ? S
          : never
}[CollectionSlug]

/**
 * New rows go to the end: `sortOrder` = last + 1 within the same organization (and within the same
 * `scope` relationship, e.g. a dish's category). Only when the caller didn't choose a position.
 */
export const appendSortOrder =
     (collection: SortableSlug, scope?: 'category'): CollectionBeforeChangeHook =>
     async ({ data, operation, req }) => {
          if (operation !== 'create' || typeof data.sortOrder === 'number') return data
          const tenant = relationId(data.tenant)
          const scopeId = scope ? relationId(data[scope]) : undefined
          const { docs } = await req.payload.find({
               collection,
               where: {
                    tenant: { equals: tenant },
                    ...(scope ? { [scope]: { equals: scopeId } } : {}),
               },
               sort: '-sortOrder',
               limit: 1,
               depth: 0,
               overrideAccess: true,
               req,
          })
          const last: { sortOrder?: number | null } | undefined = docs[0]
          return { ...data, sortOrder: (last?.sortOrder ?? 0) + 1 }
     }
