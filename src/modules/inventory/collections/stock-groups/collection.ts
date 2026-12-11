import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     adminTitleField,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
     translatedTextField,
} from '@/modules/core/payload'

import { STOCK_GROUP_LIMITS } from './constants'

/**
 * Stock groups (Module 17 spec §3.1): the restaurant's own groups of stock items (Meat & fish,
 * Dry goods, Bar…), in three languages. Organization-scoped (one list for every branch): the
 * multi-tenant plugin adds `tenant`. Deleting one still used by an item is refused (server action);
 * archived items lose it (the link is set to null).
 */
export const StockGroups: CollectionConfig = {
     slug: 'stock-groups',
     typescript: { interface: 'StockGroup' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'title',
          defaultColumns: ['title', 'sortOrder', 'tenant'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: { beforeChange: [requireTenantManager] },
     fields: [
          translatedTextField({ name: 'name', required: true, maxLength: STOCK_GROUP_LIMITS.name }),
          adminTitleField(),
          /** Order on screen (tabs, the item form) — smaller first */
          { name: 'sortOrder', type: 'number', defaultValue: 0, index: true },
     ],
}
