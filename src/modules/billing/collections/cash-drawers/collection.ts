import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'

import { DRAWER_STATUSES } from './constants'

/**
 * Cash drawers (Module 3 spec §4): each opening of a branch's drawer — the float it started with,
 * who opened it and when; once closed, the cash counted and what was expected (float + cash sales
 * + pay ins − pay outs − cash refunds) with the difference — dollars and Riel each on their own
 * (rows closed before 2026-12-03: one total, Riel counted at the day's rate). A drawer handed over
 * to the next cashier names them; the one it went on as names it. Outlet-scoped. Written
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
          // Riel kept apart from the dollars (whole Riel): the float, and at closing its totals
          { name: 'floatKhr', type: 'number', min: 0 },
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
          // Dollars counted (rows closed before 2026-12-03: dollars + Riel at the rate)
          { name: 'counted', type: 'number', min: 0 },
          { name: 'cashSales', type: 'number' },
          { name: 'payIns', type: 'number' },
          { name: 'payOuts', type: 'number' },
          { name: 'refunds', type: 'number' },
          { name: 'expected', type: 'number' },
          /** counted − expected: over (+) or short (−) */
          { name: 'difference', type: 'number' },
          { name: 'cashSalesKhr', type: 'number' },
          { name: 'payInsKhr', type: 'number' },
          { name: 'payOutsKhr', type: 'number' },
          { name: 'expectedKhr', type: 'number' },
          { name: 'differenceKhr', type: 'number' },
          { name: 'note', type: 'textarea' },
          /**
           * Shift to shift (decided 2026-12-15): of the cash counted at closing, what stays in the
           * drawer for the next shift (the next "Open drawer" starts from it); the rest was taken
           * out (to the owner / safe). Empty on drawers closed before: all of it taken out.
           */
          { name: 'leftUsd', type: 'number', min: 0 },
          { name: 'leftKhr', type: 'number', min: 0 },
          /**
           * Handover (decided 2026-12-04): the next cashier counted this drawer's cash and went on
           * with it — this one closed with their count, theirs opened with that cash as its float
           */
          { name: 'handedTo', type: 'text' },
          { name: 'handedToStaff', type: 'relationship', relationTo: 'staff-members' },
          /** On the drawer that went on: the one it continued, and who held it */
          { name: 'continuedFrom', type: 'relationship', relationTo: 'cash-drawers' },
          { name: 'continuedFromBy', type: 'text' },
          /**
           * Handover add-on (decided 2026-12-07): cash the incoming cashier put in on top of the
           * counted cash (also a pay in "Added at handover"), so reports can show it apart
           */
          { name: 'handoverAdded', type: 'number', min: 0 },
          { name: 'handoverAddedKhr', type: 'number', min: 0 },
     ],
}
