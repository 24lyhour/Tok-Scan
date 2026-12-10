import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'

import { INVENTORY_LIMITS, INVENTORY_STATUSES } from './constants'

/**
 * Inventories (inventory module). Organization-scoped: the multi-tenant plugin adds `tenant`
 * (../index.ts → tenant scope). Access rules only from @/modules/core (ARCHITECTURE rule 6);
 * limits from constants.ts, so the form and the database can't drift.
 */
export const Inventories: CollectionConfig = {
     slug: 'inventories',
     typescript: { interface: 'Inventory' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'name',
          defaultColumns: ['name', 'status', 'tenant'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: { beforeChange: [requireTenantManager] },
     fields: [
          { name: 'name', type: 'text', required: true, maxLength: INVENTORY_LIMITS.name },
          {
               name: 'status',
               type: 'select',
               defaultValue: 'active',
               options: [...INVENTORY_STATUSES],
               index: true,
          },
     ],
}
