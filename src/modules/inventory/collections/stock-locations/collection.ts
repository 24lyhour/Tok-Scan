import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import { STOCK_LOCATION_KINDS, STOCK_LOCATION_LIMITS, STOCK_LOCATION_STATUSES } from './constants'

/**
 * Stock locations (Module 17 spec §3.2): where a branch keeps stock — Store room, Kitchen, Bar.
 * Stock is counted per location. Tenant-scoped (the plugin adds `tenant`) AND outlet-scoped (Module
 * 14 §5). `salesDefault`: where sold dishes take their recipe from (phase 3) — one per branch.
 * Never deleted once used — archived (the ledger names it).
 */
export const StockLocations: CollectionConfig = {
     slug: 'stock-locations',
     typescript: { interface: 'StockLocation' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'name',
          defaultColumns: ['name', 'kind', 'outlet', 'status', 'tenant'],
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
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
               // Only outlets of the location's own organization
               filterOptions: ({ data }) => {
                    const tenant = relationId(data?.tenant as number | { id: number } | undefined)
                    return tenant ? { tenant: { equals: tenant } } : true
               },
          },
          { name: 'name', type: 'text', required: true, maxLength: STOCK_LOCATION_LIMITS.name },
          {
               name: 'kind',
               type: 'select',
               options: [...STOCK_LOCATION_KINDS],
               defaultValue: 'store',
               required: true,
          },
          { name: 'salesDefault', type: 'checkbox', defaultValue: false },
          {
               name: 'status',
               type: 'select',
               defaultValue: 'active',
               options: [...STOCK_LOCATION_STATUSES],
               index: true,
          },
     ],
}
