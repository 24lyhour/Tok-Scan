import { type CollectionBeforeChangeHook, ValidationError } from 'payload'

import { relationId } from '@/shared/lib/payload'

import type { MenuErrorCode } from '../../../validation/errors'

/** A category's menus must belong to the category's own organization. */
export const requireSameTenantMenus: CollectionBeforeChangeHook = async ({
     data,
     originalDoc,
     req,
}) => {
     const ids = (data.menus ?? []).map(relationId).filter((id: unknown) => typeof id === 'number')
     const tenant = relationId(data.tenant ?? originalDoc?.tenant)
     if (ids.length === 0 || tenant === undefined) return data
     const { totalDocs } = await req.payload.count({
          collection: 'menus',
          where: { and: [{ id: { in: ids } }, { tenant: { equals: tenant } }] },
          overrideAccess: true,
          req,
     })
     if (totalDocs !== ids.length) {
          const code: MenuErrorCode = 'menuInvalid'
          throw new ValidationError({ errors: [{ message: code, path: 'menus' }] })
     }
     return data
}
