import { APIError, type CollectionBeforeChangeHook } from 'payload'

import { menuLimitFor } from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import type { MenuErrorCode } from '../../../validation/errors'

/**
 * One more menu than the plan allows is refused (free trial / Starter: 3; Growth and up: no limit).
 * Runs on every create — forms, Payload admin, REST / GraphQL — so the API can't skip it.
 */
export const enforceMenuLimit: CollectionBeforeChangeHook = async ({ operation, data, req }) => {
     if (operation !== 'create') return data
     const tenant = relationId(data?.tenant)
     if (!tenant) return data
     const organization = await req.payload
          .findByID({
               collection: 'organizations',
               id: tenant,
               depth: 0,
               overrideAccess: true,
               req,
          })
          .catch(() => null)
     const limit = menuLimitFor(organization ?? undefined)
     if (limit === null) return data
     const { totalDocs } = await req.payload.count({
          collection: 'menus',
          where: { tenant: { equals: tenant } },
          overrideAccess: true,
          req,
     })
     if (totalDocs >= limit) {
          const code: MenuErrorCode = 'menuLimit'
          throw new APIError(code, 403, { limit }, true)
     }
     return data
}
