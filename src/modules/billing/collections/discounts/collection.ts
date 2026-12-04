import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'

/**
 * Discounts (Module 3 spec §5): the % off one visit's bill, why, who gave it and who approved it
 * ("Discount · Member 10% — Authorised · Sokha"). One per visit (`session` unique): changing it
 * replaces it, 0 % removes it. Paying copies it onto the invoice. Outlet-scoped; written only by
 * tok-scan's server after the approval check.
 */
export const Discounts: CollectionConfig = {
     slug: 'discounts',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'reason',
          defaultColumns: ['session', 'percent', 'reason', 'approvedBy', 'at'],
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
               name: 'session',
               type: 'relationship',
               relationTo: 'table-sessions',
               required: true,
               unique: true,
          },
          { name: 'percent', type: 'number', required: true, min: 0, max: 100 },
          { name: 'reason', type: 'text', required: true },
          { name: 'at', type: 'date', required: true },
          { name: 'by', type: 'text', required: true },
          { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
          { name: 'approvedBy', type: 'text', required: true },
          { name: 'approvedStaff', type: 'relationship', relationTo: 'staff-members' },
     ],
}
