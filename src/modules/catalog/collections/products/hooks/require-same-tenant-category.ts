import { type CollectionBeforeChangeHook, ValidationError } from 'payload'

import { relationId } from '@/shared/lib/payload'

import type { MenuErrorCode } from '../../../validation/errors'

/** A dish's category must belong to the dish's own organization (Module 8 rule 2). */
export const requireSameTenantCategory: CollectionBeforeChangeHook = async ({
     data,
     originalDoc,
     req,
}) => {
     const categoryId = relationId(data.category ?? originalDoc?.category)
     const tenant = relationId(data.tenant ?? originalDoc?.tenant)
     if (categoryId === undefined || tenant === undefined) return data
     const category = await req.payload
          .findByID({
               collection: 'categories',
               id: categoryId,
               depth: 0,
               overrideAccess: true,
               req,
          })
          .catch(() => null)
     if (!category || relationId(category.tenant) !== tenant) {
          const code: MenuErrorCode = 'categoryInvalid'
          throw new ValidationError({ errors: [{ message: code, path: 'category' }] })
     }
     return data
}
