import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import { STOCK_MOVEMENT_KINDS, STOCK_MOVEMENT_LIMITS } from './constants'

const sameTenant = ({ data }: { data?: { tenant?: unknown } }) => {
     const tenant = relationId(data?.tenant as number | { id: number } | undefined)
     return tenant ? { tenant: { equals: tenant } } : true
}

/**
 * The stock ledger (Module 17 spec §3.3): every change of stock is one line — never edited, never
 * deleted (a mistake is fixed by a new line). `quantity` is signed (+ in, − out) in the item's base
 * unit; `unitCost` the item's average cost at that moment. Written only by the inventory server
 * (server/ledger.ts), together with stock-levels, in one database transaction. Tenant- and
 * outlet-scoped (Module 14 §5).
 */
export const StockMovements: CollectionConfig = {
     slug: 'stock-movements',
     typescript: { interface: 'StockMovement' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          defaultColumns: ['at', 'kind', 'item', 'location', 'quantity', 'by'],
     },
     access: { read: tenantMembers, create: nobody, update: nobody, delete: nobody },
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
          {
               name: 'kind',
               type: 'select',
               options: [...STOCK_MOVEMENT_KINDS],
               required: true,
               index: true,
          },
          { name: 'quantity', type: 'number', required: true },
          { name: 'unitCost', type: 'number', required: true, min: 0 },
          /** A sale or its return: the order it came from (never deducted twice) */
          { name: 'order', type: 'relationship', relationTo: 'orders', index: true },
          /** Required for adjust and waste (checked by the server) */
          { name: 'reason', type: 'text', maxLength: STOCK_MOVEMENT_LIMITS.reason },
          /** Who did it: their name as it was, and the staff member if signed in with a PIN */
          { name: 'by', type: 'text', required: true },
          { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
          { name: 'at', type: 'date', required: true, index: true },
     ],
}
