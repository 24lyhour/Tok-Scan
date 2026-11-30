import { APIError, type CollectionBeforeDeleteHook } from 'payload'

import type { MenuErrorCode } from '../../../validation/errors'

/** A category that still has dishes can't be deleted (Module 8 rule 1) — move or delete them first. */
export const blockDeleteWithProducts: CollectionBeforeDeleteHook = async ({ id, req }) => {
     const { totalDocs } = await req.payload.count({
          collection: 'products',
          where: { category: { equals: id } },
          overrideAccess: true,
          req,
     })
     if (totalDocs > 0) {
          const code: MenuErrorCode = 'categoryInUse'
          throw new APIError(code, 400, { dishes: totalDocs }, true)
     }
}
