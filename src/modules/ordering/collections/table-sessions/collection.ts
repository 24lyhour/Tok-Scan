import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantManagers, tenantMembers } from '@/modules/core/payload'
import { STAFF_PAY_METHODS } from '@/modules/payment-methods/rules'

import { serverOnly } from '../server-write'

import { ORDER_TYPES } from '../orders/constants'
import { SESSION_STATUSES } from './constants'

/**
 * Table sessions — one table's visit (guide p.19): it starts with the first order and ties every
 * order and payment to one table and one bill. A takeaway is a visit with no table (one order, its
 * own bill). Tenant- and outlet-scoped. Created only by the
 * server (guests have no account); never deleted (financial history).
 */
export const TableSessions: CollectionConfig = {
     slug: 'table-sessions',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'number',
          defaultColumns: ['number', 'table', 'status', 'startedAt'],
     },
     access: {
          read: tenantMembers,
          create: nobody,
          update: tenantManagers,
          delete: nobody,
     },
     fields: [
          { name: 'number', type: 'text', required: true, index: true, access: serverOnly },
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
               access: serverOnly,
          },
          {
               // None for a takeaway (`type`)
               name: 'table',
               type: 'relationship',
               relationTo: 'tables',
               index: true,
               access: serverOnly,
          },
          {
               name: 'type',
               type: 'select',
               options: [...ORDER_TYPES],
               // Not required: rows from before takeaway existed are dine-in
               defaultValue: 'dine_in',
               access: serverOnly,
          },
          {
               name: 'status',
               type: 'select',
               options: [...SESSION_STATUSES],
               defaultValue: 'open',
               required: true,
               index: true,
          },
          {
               // The guest's bill request (guide S08): how they'll pay the staff member who comes
               name: 'billMethod',
               type: 'select',
               options: [...STAFF_PAY_METHODS],
               access: serverOnly,
          },
          { name: 'startedAt', type: 'date', required: true, access: serverOnly },
          { name: 'closedAt', type: 'date' },
     ],
}
