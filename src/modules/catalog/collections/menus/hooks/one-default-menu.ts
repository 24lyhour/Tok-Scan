import type {
     CollectionAfterChangeHook,
     CollectionAfterDeleteHook,
     CollectionBeforeChangeHook,
} from 'payload'

import { relationId } from '@/shared/lib/payload'

/** The first menu of a restaurant is its default (shown when no schedule matches). */
export const firstMenuIsDefault: CollectionBeforeChangeHook = async ({ operation, data, req }) => {
     if (operation !== 'create' || data.isDefault) return data
     const tenant = relationId(data.tenant)
     if (!tenant) return data
     const { totalDocs } = await req.payload.count({
          collection: 'menus',
          where: { tenant: { equals: tenant } },
          overrideAccess: true,
          req,
     })
     return totalDocs === 0 ? { ...data, isDefault: true } : data
}

/** Only one default per restaurant: making one default clears the others. */
export const keepOneDefault: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
     if (!doc.isDefault || previousDoc?.isDefault) return doc
     const tenant = relationId(doc.tenant)
     if (!tenant) return doc
     await req.payload.update({
          collection: 'menus',
          where: {
               and: [
                    { tenant: { equals: tenant } },
                    { id: { not_equals: doc.id } },
                    { isDefault: { equals: true } },
               ],
          },
          data: { isDefault: false },
          overrideAccess: true,
          req,
     })
     return doc
}

/** Deleting the default menu makes the first remaining one the default. */
export const reassignDefault: CollectionAfterDeleteHook = async ({ doc, req }) => {
     if (!doc.isDefault) return doc
     const tenant = relationId(doc.tenant)
     if (!tenant) return doc
     const next = await req.payload.find({
          collection: 'menus',
          where: { tenant: { equals: tenant } },
          sort: 'sortOrder',
          limit: 1,
          depth: 0,
          overrideAccess: true,
          req,
     })
     const first = next.docs[0]
     if (first) {
          await req.payload.update({
               collection: 'menus',
               id: first.id,
               data: { isDefault: true },
               overrideAccess: true,
               req,
          })
     }
     return doc
}

/**
 * The FIRST menu of a restaurant gets every category that is in no menu yet: before menus, guests
 * saw every category; after the first menu they still do (membership is explicit from then on).
 */
export const firstMenuTakesCategories: CollectionAfterChangeHook = async ({
     doc,
     operation,
     req,
}) => {
     if (operation !== 'create') return doc
     const tenant = relationId(doc.tenant)
     if (!tenant) return doc
     const { totalDocs } = await req.payload.count({
          collection: 'menus',
          where: { tenant: { equals: tenant } },
          overrideAccess: true,
          req,
     })
     if (totalDocs !== 1) return doc
     const { docs } = await req.payload.find({
          collection: 'categories',
          where: { tenant: { equals: tenant } },
          pagination: false,
          depth: 0,
          overrideAccess: true,
          req,
     })
     for (const category of docs) {
          if ((category.menus ?? []).length > 0) continue
          await req.payload.update({
               collection: 'categories',
               id: category.id,
               data: { menus: [doc.id] },
               overrideAccess: true,
               req,
          })
     }
     return doc
}
