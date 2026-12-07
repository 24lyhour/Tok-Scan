import { type CollectionBeforeChangeHook, type CollectionConfig, ValidationError } from 'payload'

import {
     ADMIN_GROUPS,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import type { MenuErrorCode } from '../../validation/errors'
import { PRODUCT_LIMITS, toCents } from '../products/constants'

/** The branch and the dish must both be this restaurant's */
const requireSameTenant: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
     const tenant = relationId(data.tenant ?? originalDoc?.tenant)
     const outletId = relationId(data.outlet ?? originalDoc?.outlet)
     const productId = relationId(data.product ?? originalDoc?.product)
     if (tenant === undefined || outletId === undefined || productId === undefined) return data
     const read = { depth: 0, overrideAccess: true, req } as const
     const [outlet, product] = await Promise.all([
          req.payload.findByID({ collection: 'outlets', id: outletId, ...read }).catch(() => null),
          req.payload
               .findByID({ collection: 'products', id: productId, ...read })
               .catch(() => null),
     ])
     if (
          !outlet ||
          !product ||
          relationId(outlet.tenant) !== tenant ||
          relationId(product.tenant) !== tenant
     ) {
          const code: MenuErrorCode = 'generic'
          throw new ValidationError({ errors: [{ message: code, path: 'outlet' }] })
     }
     return data
}

/**
 * A dish's price or sold out at ONE branch (decided 2026-12-07, guide p.20 "branch-specific price
 * or sold out"): the menu is shared by every branch; a row here changes it for one. No price = the
 * menu price. One row per branch and dish. Read by the guest menu, the POS and orders (so a bill
 * charges the branch's price); written by the owner / managers (Edit dish → Prices per branch).
 */
export const OutletProductOverrides: CollectionConfig = {
     slug: 'outlet-product-overrides',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          defaultColumns: ['product', 'outlet', 'price', 'soldOut'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: { beforeChange: [requireTenantManager, requireSameTenant] },
     indexes: [{ fields: ['outlet', 'product'], unique: true }],
     fields: [
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
          },
          {
               name: 'product',
               type: 'relationship',
               relationTo: 'products',
               required: true,
               index: true,
          },
          {
               // USD at this branch; empty = the menu price
               name: 'price',
               type: 'number',
               min: 0,
               max: PRODUCT_LIMITS.priceMax,
               hooks: {
                    beforeChange: [
                         ({ value }) => (typeof value === 'number' ? toCents(value) : value),
                    ],
               },
          },
          // Sold out at this branch only (the dish's own Available switch = every branch)
          { name: 'soldOut', type: 'checkbox', defaultValue: false },
     ],
}
