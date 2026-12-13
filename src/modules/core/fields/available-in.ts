import { type CollectionBeforeChangeHook, type Field, ValidationError } from 'payload'

import { relationId } from '@/shared/lib/payload'

/**
 * "Available in" (decided 2026-12-13): the outlets that sell / keep a menu category, a dish or a
 * stock item. The restaurant keeps ONE list; each item ticks its outlets, so a branch can have
 * dishes of its own. A dish shows at an outlet only when it AND its category are ticked there.
 * Empty = no outlet. Created without the field (Payload admin, API, scripts): every outlet.
 */
export function availableInField(): Field {
     return {
          name: 'outlets',
          type: 'relationship',
          relationTo: 'outlets',
          hasMany: true,
          index: true,
          admin: {
               position: 'sidebar',
               description: 'Outlets that have it (empty = none)',
          },
          // Only outlets of the item's own organization
          filterOptions: ({ data }) => {
               const tenant = relationId(data?.tenant as number | { id: number } | undefined)
               return tenant ? { tenant: { equals: tenant } } : true
          },
     }
}

/**
 * Collection hook for `availableInField`: created without outlets → every outlet of its
 * organization; outlets of another organization are refused (Module 14 §5).
 */
export const requireOwnOutlets: CollectionBeforeChangeHook = async ({
     data,
     originalDoc,
     operation,
     req,
}) => {
     const tenant = relationId(data?.tenant ?? originalDoc?.tenant)
     if (tenant === undefined) return data
     const own = async () =>
          (
               await req.payload.find({
                    collection: 'outlets',
                    where: { tenant: { equals: tenant } },
                    select: {},
                    pagination: false,
                    depth: 0,
                    overrideAccess: true,
                    req,
               })
          ).docs.map((o) => o.id)

     if (data.outlets === undefined) {
          if (operation === 'create') return { ...data, outlets: await own() }
          return data
     }
     const wanted = ((data.outlets ?? []) as (number | { id: number })[])
          .map((o) => relationId(o))
          .filter((id): id is number => id !== undefined)
     if (wanted.length === 0) return { ...data, outlets: [] }
     const mine = new Set(await own())
     if (wanted.some((id) => !mine.has(id))) {
          throw new ValidationError({ errors: [{ message: 'outletInvalid', path: 'outlets' }] })
     }
     return { ...data, outlets: [...new Set(wanted)] }
}

/** Where: available in this outlet */
export const availableIn = (outletId: number) => ({ outlets: { in: [outletId] } })
