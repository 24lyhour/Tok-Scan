import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import { STOCKTAKE_LIMITS, STOCKTAKE_STATUSES } from './constants'

const sameTenant = ({ data }: { data?: { tenant?: unknown } }) => {
     const tenant = relationId(data?.tenant as number | { id: number } | undefined)
     return tenant ? { tenant: { equals: tenant } } : true
}

/**
 * Stocktakes (Module 17 spec §3.7): staff count one location of a branch. Started with every item
 * the location keeps (what tok-scan expected then); counts are saved as staff go; **Complete** sets
 * each counted item to what was counted — one `adjust` ledger line per difference, in one
 * transaction (server/stocktakes.ts). Numbered per organization and month: STK-MHB-2612-00001.
 * Written only by the server; never deleted (cancelled instead).
 */
export const Stocktakes: CollectionConfig = {
     slug: 'stocktakes',
     typescript: { interface: 'Stocktake' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'number',
          defaultColumns: ['number', 'startedAt', 'status', 'location', 'outlet'],
     },
     access: { read: tenantMembers, create: nobody, update: nobody, delete: nobody },
     fields: [
          { name: 'number', type: 'text', required: true, unique: true, index: true },
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
               filterOptions: sameTenant,
          },
          {
               name: 'location',
               type: 'relationship',
               relationTo: 'stock-locations',
               required: true,
               index: true,
          },
          {
               name: 'lines',
               type: 'array',
               maxRows: STOCKTAKE_LIMITS.lines,
               fields: [
                    {
                         name: 'item',
                         type: 'relationship',
                         relationTo: 'stock-items',
                         required: true,
                    },
                    /**
                     * Base units tok-scan expected: on hand when counting started; once completed,
                     * on hand at that moment (the difference is taken from it)
                     */
                    { name: 'expected', type: 'number', required: true, defaultValue: 0 },
                    /** Base units counted (empty = not counted: its stock doesn't change) */
                    { name: 'counted', type: 'number', min: 0 },
                    /** counted − expected, set on Complete */
                    { name: 'difference', type: 'number' },
                    /** USD per base unit at Complete (the item's average cost) */
                    { name: 'unitCost', type: 'number' },
               ],
          },
          {
               name: 'status',
               type: 'select',
               options: [...STOCKTAKE_STATUSES],
               defaultValue: 'counting',
               required: true,
               index: true,
          },
          { name: 'note', type: 'text', maxLength: STOCKTAKE_LIMITS.note },
          /** Σ difference × unit cost, USD (− = stock missing), set on Complete */
          { name: 'value', type: 'number' },
          { name: 'startedAt', type: 'date', required: true, index: true },
          { name: 'by', type: 'text', required: true },
          { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
          { name: 'countedAt', type: 'date' },
          { name: 'completedAt', type: 'date' },
          { name: 'completedBy', type: 'text' },
          { name: 'completedStaff', type: 'relationship', relationTo: 'staff-members' },
     ],
}
