import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

const sameTenant = ({ data }: { data?: { tenant?: unknown } }) => {
     const tenant = relationId(data?.tenant as number | { id: number } | undefined)
     return tenant ? { tenant: { equals: tenant } } : true
}

/**
 * Stock on hand (Module 17 spec §3.4): one row per stock item × location, the sum of its ledger
 * lines — kept by server/ledger.ts with each movement, for fast screens. May go below zero (a sale
 * is never blocked by stock, spec §4.5). Tenant- and outlet-scoped.
 */
export const StockLevels: CollectionConfig = {
     slug: 'stock-levels',
     typescript: { interface: 'StockLevel' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          defaultColumns: ['item', 'location', 'quantity', 'updatedAt'],
     },
     access: { read: tenantMembers, create: nobody, update: nobody, delete: nobody },
     indexes: [{ fields: ['item', 'location'], unique: true }],
     fields: [
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
               filterOptions: sameTenant,
          },
          {
               name: 'item',
               type: 'relationship',
               relationTo: 'stock-items',
               required: true,
               index: true,
          },
          {
               name: 'location',
               type: 'relationship',
               relationTo: 'stock-locations',
               required: true,
               index: true,
          },
          { name: 'quantity', type: 'number', required: true, defaultValue: 0 },
     ],
}
