import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'

import { INVOICE_STATUSES } from './constants'

/**
 * Invoices (Module 3 spec §1–2): INV-{CODE}-YYMM-NNNNN, the orders it bills, their totals (the sum
 * of the orders' own totals) and the Riel rate of the day. Outlet-scoped. Written only by
 * tok-scan's server after it checked who is paying (create / update: nobody through the API);
 * never deleted (financial history).
 */
export const Invoices: CollectionConfig = {
     slug: 'invoices',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'number',
          defaultColumns: ['number', 'table', 'total', 'status', 'paidAt'],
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
          // None for a takeaway
          { name: 'table', type: 'relationship', relationTo: 'tables' },
          {
               name: 'session',
               type: 'relationship',
               relationTo: 'table-sessions',
               required: true,
               index: true,
          },
          { name: 'orders', type: 'relationship', relationTo: 'orders', hasMany: true },
          {
               // The billed order ids, sorted: the same orders can't be billed twice (rule #6)
               name: 'billKey',
               type: 'text',
               required: true,
               unique: true,
               admin: { hidden: true },
          },
          {
               name: 'status',
               type: 'select',
               options: [...INVOICE_STATUSES],
               required: true,
               index: true,
          },
          { name: 'subtotal', type: 'number', required: true, min: 0 },
          { name: 'discount', type: 'number', required: true, min: 0, defaultValue: 0 },
          /** The discount as given: %, why, who approved it ("Authorised · Sokha") */
          { name: 'discountPercent', type: 'number', min: 0, max: 100 },
          { name: 'discountReason', type: 'text' },
          { name: 'discountApprovedBy', type: 'text' },
          { name: 'serviceCharge', type: 'number', required: true, min: 0 },
          { name: 'vat', type: 'number', required: true, min: 0 },
          { name: 'total', type: 'number', required: true, min: 0 },
          { name: 'paid', type: 'number', required: true, min: 0 },
          /** Refunded so far (refunds are their own entries); all of it → status Refunded */
          { name: 'refunded', type: 'number', min: 0, defaultValue: 0 },
          /** KHR per USD that day, and the total in Riel (nearest 100) */
          { name: 'exchangeRate', type: 'number', required: true, min: 0 },
          { name: 'totalKhr', type: 'number', required: true, min: 0 },
          { name: 'issuedAt', type: 'date', required: true, index: true },
          { name: 'paidAt', type: 'date', index: true },
          /** Who took the payment: name, and the staff member signed in with their PIN */
          { name: 'by', type: 'text', required: true },
          { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
     ],
}
