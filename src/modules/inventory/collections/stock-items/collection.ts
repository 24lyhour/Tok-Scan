import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     adminTitleField,
     availableInField,
     requireOwnOutlets,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
     translatedTextField,
} from '@/modules/core/payload'

import { relationId } from '@/shared/lib/payload'

import { STOCK_ITEM_LIMITS, STOCK_ITEM_STATUSES, STOCK_UNITS } from './constants'

/**
 * Stock items (Module 17 spec §3.1): what the restaurant buys and keeps — raw materials (rice,
 * chicken, coffee beans) and ready goods (cans, bottles). Counted in a base unit (g, ml, piece);
 * bought in a buying unit that converts to it. Organization-scoped (one list for every branch):
 * the multi-tenant plugin adds `tenant`; `outlets` = the branches that keep it (Available in). Never deleted once used — archived (the ledger names it).
 */
export const StockItems: CollectionConfig = {
     slug: 'stock-items',
     typescript: { interface: 'StockItem' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'title',
          defaultColumns: ['title', 'group', 'baseUnit', 'status', 'tenant'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: { beforeChange: [requireTenantManager, requireOwnOutlets] },
     fields: [
          translatedTextField({ name: 'name', required: true, maxLength: STOCK_ITEM_LIMITS.name }),
          adminTitleField(),
          availableInField(),
          { name: 'sku', type: 'text', maxLength: STOCK_ITEM_LIMITS.sku, index: true },
          /** The restaurant's own group (empty = no group) */
          {
               name: 'group',
               type: 'relationship',
               relationTo: 'stock-groups',
               index: true,
               // Only groups of the item's own organization
               filterOptions: ({ data }) => {
                    const tenant = relationId(data?.tenant as number | { id: number } | undefined)
                    return tenant ? { tenant: { equals: tenant } } : true
               },
          },
          {
               name: 'baseUnit',
               type: 'select',
               options: [...STOCK_UNITS],
               defaultValue: 'piece',
               required: true,
          },
          /** "sack 25 kg", "case of 24" — empty: bought in the base unit */
          { name: 'buyUnit', type: 'text', maxLength: STOCK_ITEM_LIMITS.buyUnit },
          /** Base units in one buying unit */
          {
               name: 'buyFactor',
               type: 'number',
               min: 0.001,
               max: STOCK_ITEM_LIMITS.buyFactorMax,
               defaultValue: 1,
               required: true,
          },
          /** USD per base unit — the weighted average, kept by goods received (spec §4.1) */
          { name: 'averageCost', type: 'number', min: 0, defaultValue: 0, required: true },
          /** Low stock at or below this, in base units (each location may set its own later) */
          { name: 'minLevel', type: 'number', min: 0, max: STOCK_ITEM_LIMITS.minLevelMax },
          {
               name: 'status',
               type: 'select',
               defaultValue: 'active',
               options: [...STOCK_ITEM_STATUSES],
               index: true,
          },
     ],
}
