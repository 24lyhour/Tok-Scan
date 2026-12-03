import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'

import { DRAWER_STATUSES } from './constants'

/**
 * Cash drawers (Module 3 spec §4): each opening of a branch's drawer — the float it started with,
 * who opened it and when; once closed, the cash counted (USD + Riel at the day's rate), what was
 * expected (float + cash sales + pay ins − pay outs) and the difference. Outlet-scoped. Written
 * only by tok-scan's server after it checked who may take payments; never deleted.
 */
export const CashDrawers: CollectionConfig = {
     slug: 'cash-drawers',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'openedAt',
          defaultColumns: ['outlet', 'status', 'openedAt', 'closedAt', 'difference'],
     },
     access: { read: tenantMembers, create: nobody, update: nobody, delete: nobody },
     fields: [
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
          },
          { name: 'status', type: 'select', options: [...DRAWER_STATUSES], required: true },
          {
               // The branch id while open, empty once closed: one open drawer per branch, even
               // when two cashiers tap "Open drawer" at the same moment
               name: 'openKey',
               type: 'text',
               unique: true,
          },
          { name: 'float', type: 'number', required: true, min: 0 },
          { name: 'openedAt', type: 'date', required: true, index: true },
          { name: 'openedBy', type: 'text', required: true },
          { name: 'openedStaff', type: 'relationship', relationTo: 'staff-members' },
          { name: 'closedAt', type: 'date' },
          { name: 'closedBy', type: 'text' },
          { name: 'closedStaff', type: 'relationship', relationTo: 'staff-members' },
          /** At closing (USD unless said): the counted cash and the totals it is checked against */
          { name: 'countedUsd', type: 'number', min: 0 },
          { name: 'countedKhr', type: 'number', min: 0 },
          { name: 'exchangeRate', type: 'number', min: 0 },
          { name: 'counted', type: 'number', min: 0 },
          { name: 'cashSales', type: 'number' },
          { name: 'payIns', type: 'number' },
          { name: 'payOuts', type: 'number' },
          { name: 'refunds', type: 'number' },
          { name: 'expected', type: 'number' },
          /** counted − expected: over (+) or short (−) */
          { name: 'difference', type: 'number' },
          { name: 'note', type: 'textarea' },
     ],
}
