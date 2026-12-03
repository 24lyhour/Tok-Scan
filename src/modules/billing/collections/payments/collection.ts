import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'

import { PAYMENT_METHODS, PAYMENT_STATUSES } from './constants'

/**
 * Payments (Module 3 spec §1, guide p.12): TXN-XXXXXXXX, the invoice it pays, method, amount and
 * — for cash — what was received and the change. The ledger: written only by tok-scan's server,
 * never edited or deleted (rule #8: corrections and refunds are new entries). Outlet-scoped.
 */
export const Payments: CollectionConfig = {
     slug: 'payments',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'number',
          defaultColumns: ['number', 'invoice', 'method', 'amount', 'status', 'at'],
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
               // Cash: the drawer it went into (Module 3 spec §4)
               name: 'drawer',
               type: 'relationship',
               relationTo: 'cash-drawers',
               index: true,
          },
          { name: 'method', type: 'select', options: [...PAYMENT_METHODS], required: true },
          { name: 'status', type: 'select', options: [...PAYMENT_STATUSES], required: true },
          { name: 'amount', type: 'number', required: true, min: 0 },
          /** Cash: what the guest handed over, and the change given back (USD) */
          { name: 'received', type: 'number', min: 0 },
          /** KHQR / card / other: the bank reference, card's last digits or wallet, if noted */
          { name: 'reference', type: 'text' },
          { name: 'change', type: 'number', min: 0 },
          // Cash in Riel (whole): handed over, and given back — `received` / `change` are the
          // dollars (decision 2026-12-03: the drawer keeps each currency apart)
          { name: 'receivedKhr', type: 'number', min: 0 },
          { name: 'changeKhr', type: 'number', min: 0 },
          { name: 'at', type: 'date', required: true, index: true },
          { name: 'by', type: 'text', required: true },
          { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
     ],
}
