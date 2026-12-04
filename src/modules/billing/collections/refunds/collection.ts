import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'

import { PAYMENT_METHODS } from '../payments/constants'
import { REFUND_REASONS } from './constants'

/**
 * Refunds (Module 3 spec §5, guide p.12): money given back on a payment — `RFD-XXXXXXXX`, how much
 * (at most what is left of the payment), why, who and the manager who approved it. A new entry:
 * the payment itself is never changed (rule #8). A cash refund comes out of the open drawer.
 * Outlet-scoped; written only by tok-scan's server; never edited or deleted.
 */
export const Refunds: CollectionConfig = {
     slug: 'refunds',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'number',
          defaultColumns: ['number', 'invoice', 'amount', 'reason', 'approvedBy', 'at'],
     },
     access: { read: tenantMembers, create: nobody, update: nobody, delete: nobody },
     fields: [
          { name: 'number', type: 'text', required: true, unique: true },
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
          },
          {
               name: 'invoice',
               type: 'relationship',
               relationTo: 'invoices',
               required: true,
               index: true,
          },
          {
               name: 'payment',
               type: 'relationship',
               relationTo: 'payments',
               required: true,
               index: true,
          },
          { name: 'method', type: 'select', options: [...PAYMENT_METHODS], required: true },
          { name: 'amount', type: 'number', required: true, min: 0 },
          { name: 'reason', type: 'select', options: [...REFUND_REASONS], required: true },
          { name: 'note', type: 'text' },
          /** Cash: the drawer the money came out of */
          { name: 'drawer', type: 'relationship', relationTo: 'cash-drawers', index: true },
          { name: 'at', type: 'date', required: true, index: true },
          { name: 'by', type: 'text', required: true },
          { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
          { name: 'approvedBy', type: 'text', required: true },
          { name: 'approvedStaff', type: 'relationship', relationTo: 'staff-members' },
     ],
}
