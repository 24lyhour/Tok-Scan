import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'

import { CASH_CURRENCIES, MOVEMENT_KINDS } from './constants'

/**
 * Pay in / pay out (Module 3 spec §4): cash put into or taken out of an open drawer for anything
 * other than a bill, in dollars or in Riel, with the reason, who and when. Part of the ledger: written only by tok-scan's
 * server, never edited or deleted (a mistake is corrected by the opposite movement). Outlet-scoped.
 */
export const CashMovements: CollectionConfig = {
     slug: 'cash-movements',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'reason',
          defaultColumns: ['drawer', 'kind', 'amount', 'reason', 'at'],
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
          {
               name: 'drawer',
               type: 'relationship',
               relationTo: 'cash-drawers',
               required: true,
               index: true,
          },
          { name: 'kind', type: 'select', options: [...MOVEMENT_KINDS], required: true },
          // In its currency: dollars (to the cent) or Riel (whole). Empty on old rows = USD
          {
               name: 'currency',
               type: 'select',
               options: [...CASH_CURRENCIES],
               defaultValue: 'USD',
          },
          { name: 'amount', type: 'number', required: true, min: 0 },
          { name: 'reason', type: 'text', required: true },
          { name: 'at', type: 'date', required: true },
          { name: 'by', type: 'text', required: true },
          { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
          // Made on the POS with no internet: the device's id for it (sent twice, saved once)
          {
               name: 'offlineId',
               type: 'text',
               unique: true,
               admin: { readOnly: true, position: 'sidebar' },
          },
     ],
}
