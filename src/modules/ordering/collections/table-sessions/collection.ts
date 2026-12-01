import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantManagers, tenantMembers } from '@/modules/core/payload'

import { serverOnly } from '../server-write'

import { SESSION_STATUSES } from './constants'

/**
 * Table sessions — one table's visit (guide p.19): it starts with the first order and ties every
 * order and payment to one table and one bill. Tenant- and outlet-scoped. Created only by the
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
               name: 'table',
               type: 'relationship',
               relationTo: 'tables',
               required: true,
               index: true,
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
          { name: 'startedAt', type: 'date', required: true, access: serverOnly },
          { name: 'closedAt', type: 'date' },
     ],
}
