import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import { STOCK_TRANSFER_LIMITS, STOCK_TRANSFER_STATUSES } from './constants'

const sameTenant = ({ data }: { data?: { tenant?: unknown } }) => {
     const tenant = relationId(data?.tenant as number | { id: number } | undefined)
     return tenant ? { tenant: { equals: tenant } } : true
}

/**
 * Stock transfers (Module 17 spec §3.6): stock moved from one location to another — inside one
 * branch (moved at once) or to another branch of the organization (sent, then received there).
 * `outlet` is the sending branch, `toOutlet` the receiving one: each sees it (Outgoing / Incoming).
 * Sending writes `transfer_out` lines, receiving `transfer_in` lines with what arrived — in one
 * transaction each (server/transfers.ts). Numbered per organization and month: TRF-MHB-2612-00001.
 * Written only by the server; never deleted.
 */
export const StockTransfers: CollectionConfig = {
     slug: 'stock-transfers',
     typescript: { interface: 'StockTransfer' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'number',
          defaultColumns: ['number', 'sentAt', 'status', 'outlet', 'toOutlet'],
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
          { name: 'from', type: 'relationship', relationTo: 'stock-locations', required: true },
          {
               name: 'toOutlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
               filterOptions: sameTenant,
          },
          { name: 'to', type: 'relationship', relationTo: 'stock-locations', required: true },
          {
               name: 'lines',
               type: 'array',
               required: true,
               minRows: 1,
               maxRows: STOCK_TRANSFER_LIMITS.lines,
               fields: [
                    {
                         name: 'item',
                         type: 'relationship',
                         relationTo: 'stock-items',
                         required: true,
                    },
                    /** Base units sent */
                    { name: 'sent', type: 'number', required: true, min: 0.001 },
                    /** Base units that arrived (empty until received) */
                    { name: 'received', type: 'number', min: 0 },
               ],
          },
          {
               name: 'status',
               type: 'select',
               options: [...STOCK_TRANSFER_STATUSES],
               defaultValue: 'sent',
               required: true,
               index: true,
          },
          { name: 'note', type: 'text', maxLength: STOCK_TRANSFER_LIMITS.note },
          { name: 'sentAt', type: 'date', required: true, index: true },
          { name: 'by', type: 'text', required: true },
          { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
          { name: 'receivedAt', type: 'date' },
          { name: 'receivedBy', type: 'text' },
          { name: 'receivedStaff', type: 'relationship', relationTo: 'staff-members' },
     ],
}
