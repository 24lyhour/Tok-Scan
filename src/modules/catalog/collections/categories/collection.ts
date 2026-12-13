import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     adminTitleField,
     appendSortOrder,
     availableInField,
     requireOwnOutlets,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
     translatedTextField,
} from '@/modules/core/payload'

import { CATEGORY_LIMITS, CATEGORY_STATUSES } from './constants'
import { blockDeleteWithProducts } from './hooks/block-delete-with-products'
import { requireSameTenantMenus } from './hooks/require-same-tenant-menus'

/**
 * Menu categories (Module 8, guide p.9) — e.g. Khmer Classics, Noodles, Drinks. Organization-wide
 * (the plugin adds `tenant`): every outlet shares the menu. Order here = order on the guest menu.
 */
export const Categories: CollectionConfig = {
     slug: 'categories',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'title',
          defaultColumns: ['title', 'status', 'sortOrder', 'tenant'],
     },
     defaultSort: 'sortOrder',
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: {
          beforeChange: [
               requireTenantManager,
               requireSameTenantMenus,
               requireOwnOutlets,
               appendSortOrder('categories'),
          ],
          beforeDelete: [blockDeleteWithProducts],
     },
     fields: [
          translatedTextField({ name: 'name', required: true, maxLength: CATEGORY_LIMITS.name }),
          adminTitleField(),
          availableInField(),
          {
               // hidden = not on the guest menu (nor its products); kept for later
               name: 'status',
               type: 'select',
               defaultValue: 'active',
               options: [...CATEGORY_STATUSES],
               index: true,
          },
          {
               // The menus this category is in (Lunch, Dinner…). With menus, none = not on the guest menu
               name: 'menus',
               type: 'relationship',
               relationTo: 'menus',
               hasMany: true,
          },
          { name: 'sortOrder', type: 'number', index: true },
     ],
}
