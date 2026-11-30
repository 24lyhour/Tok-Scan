import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     adminTitleField,
     appendSortOrder,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
     translatedTextField,
} from '@/modules/core/payload'

import { CATEGORY_LIMITS } from './constants'
import { blockDeleteWithProducts } from './hooks/block-delete-with-products'

/**
 * Menu categories (Module 8, guide p.9) — e.g. Khmer Classics, Noodles, Drinks. Organization-wide
 * (the plugin adds `tenant`): every outlet shares the menu. Order here = order on the guest menu.
 */
export const Categories: CollectionConfig = {
     slug: 'categories',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'title',
          defaultColumns: ['title', 'sortOrder', 'tenant'],
     },
     defaultSort: 'sortOrder',
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: {
          beforeChange: [requireTenantManager, appendSortOrder('categories')],
          beforeDelete: [blockDeleteWithProducts],
     },
     fields: [
          translatedTextField({ name: 'name', required: true, maxLength: CATEGORY_LIMITS.name }),
          adminTitleField(),
          { name: 'sortOrder', type: 'number', index: true },
     ],
}
