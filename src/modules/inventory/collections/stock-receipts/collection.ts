import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import { STOCK_RECEIPT_LIMITS, STOCK_RECEIPT_STATUSES } from './constants'

const sameTenant = ({ data }: { data?: { tenant?: unknown } }) => {
     const tenant = relationId(data?.tenant as number | { id: number } | undefined)
     return tenant ? { tenant: { equals: tenant } } : true
}

/**
 * Goods received (Module 17 spec §3.5): a delivery added to one location of a branch — what came,
 * how much (buying units) and at what cost. Saving it writes one `receive` ledger line per line and
 * updates each item's average cost, in one transaction (server/ledger.ts). Numbered per organization
 * and month like invoices: GRN-MHB-2612-00001. Written only by the server; never deleted.
 */
export const StockReceipts: CollectionConfig = {
     slug: 'stock-receipts',
     typescript: { interface: 'StockReceipt' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'number',
          defaultColumns: ['number', 'receivedAt', 'supplier', 'total', 'outlet'],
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
          { name: 'location', type: 'relationship', relationTo: 'stock-locations', required: true },
          { name: 'supplier', type: 'text', maxLength: STOCK_RECEIPT_LIMITS.supplier },
          /** The supplier's invoice or delivery note number */
          { name: 'invoiceRef', type: 'text', maxLength: STOCK_RECEIPT_LIMITS.invoiceRef },
          {
               name: 'lines',
               type: 'array',
               required: true,
               minRows: 1,
               maxRows: STOCK_RECEIPT_LIMITS.lines,
               fields: [
                    {
                         name: 'item',
                         type: 'relationship',
                         relationTo: 'stock-items',
                         required: true,
                    },
                    /** In buying units (2 sacks) */
                    { name: 'quantity', type: 'number', required: true, min: 0.001 },
                    /** USD for one buying unit */
                    { name: 'cost', type: 'number', required: true, min: 0 },
                    /** What it added to stock, in base units (2 × 25 000 g) */
                    { name: 'baseQuantity', type: 'number', required: true },
                    /** The buying unit as it was ("sack 25 kg"), for reading it later */
                    { name: 'buyUnit', type: 'text' },
               ],
          },
          { name: 'total', type: 'number', required: true, min: 0 },
          {
               name: 'status',
               type: 'select',
               options: [...STOCK_RECEIPT_STATUSES],
               defaultValue: 'received',
               required: true,
          },
          { name: 'receivedAt', type: 'date', required: true, index: true },
          { name: 'by', type: 'text', required: true },
          { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
     ],
}
