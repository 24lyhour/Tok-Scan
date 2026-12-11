import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import { RECIPE_LIMITS } from './constants'

/** Only documents of the recipe's own organization */
const sameTenant = ({ data }: { data?: { tenant?: unknown } }) => {
     const tenant = relationId(data?.tenant as number | { id: number } | undefined)
     return tenant ? { tenant: { equals: tenant } } : true
}

/**
 * Recipes (Module 17 spec §3.8): what one menu dish uses from stock — Fish Amok = 180 g fish +
 * 100 ml coconut milk + 1 banana leaf. One per product; each line a stock item and a quantity in
 * its base unit. Gives the dish's cost (lines × average cost) and, later, takes it out of stock
 * when the dish is sold. Organization-scoped like the menu (the plugin adds `tenant`).
 */
export const Recipes: CollectionConfig = {
     slug: 'recipes',
     typescript: { interface: 'Recipe' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'product',
          defaultColumns: ['product', 'tenant', 'updatedAt'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: { beforeChange: [requireTenantManager] },
     fields: [
          {
               name: 'product',
               type: 'relationship',
               relationTo: 'products',
               required: true,
               unique: true,
               filterOptions: sameTenant,
          },
          {
               name: 'lines',
               type: 'array',
               maxRows: RECIPE_LIMITS.lines,
               fields: [
                    {
                         name: 'item',
                         type: 'relationship',
                         relationTo: 'stock-items',
                         required: true,
                         filterOptions: sameTenant,
                    },
                    {
                         name: 'quantity',
                         type: 'number',
                         required: true,
                         min: 0.001,
                         max: RECIPE_LIMITS.quantityMax,
                    },
               ],
          },
     ],
}
