import { type CollectionBeforeChangeHook, ValidationError } from 'payload'

import { relationId } from '@/shared/lib/payload'

/** A table's menu must be one of the table's own organization (or none). */
export const requireSameTenantMenu: CollectionBeforeChangeHook = async ({
     data,
     originalDoc,
     req,
}) => {
     const menuId = relationId(data.menu)
     const tenant = relationId(data.tenant ?? originalDoc?.tenant)
     if (menuId === undefined || tenant === undefined) return data
     const menu = await req.payload
          .findByID({ collection: 'menus', id: menuId, depth: 0, overrideAccess: true, req })
          .catch(() => null)
     if (!menu || relationId(menu.tenant) !== tenant) {
          throw new ValidationError({ errors: [{ message: 'menuInvalid', path: 'menu' }] })
     }
     return data
}
