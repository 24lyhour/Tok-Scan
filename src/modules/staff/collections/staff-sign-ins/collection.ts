import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantManagers } from '@/modules/core/payload'

import { SIGN_OUT_KINDS } from './constants'

/**
 * Staff sign-ins (decided 2026-12-04): one row per PIN sign-in on a staff device — who, which
 * device, when they signed in and out, and how it ended. The Staff page shows each person's latest
 * one and their log day by day. Outlet-scoped. Written only by tok-scan's server (the PIN pad, Sign
 * out, staff mode ending), never through the API; the owner and managers read it.
 */
export const StaffSignIns: CollectionConfig = {
     slug: 'staff-sign-ins',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'signedInAt',
          defaultColumns: ['staff', 'deviceLabel', 'signedInAt', 'signedOutAt', 'endedHow'],
     },
     access: { read: tenantManagers, create: nobody, update: nobody, delete: nobody },
     fields: [
          {
               name: 'staff',
               type: 'relationship',
               relationTo: 'staff-members',
               required: true,
               index: true,
          },
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
          },
          /** The staff device's id (its pass and its row in `staff-devices`) */
          { name: 'deviceId', type: 'text', required: true, index: true },
          /** "Chrome · Mac" */
          { name: 'deviceLabel', type: 'text' },
          { name: 'signedInAt', type: 'date', required: true, index: true },
          { name: 'signedOutAt', type: 'date', index: true },
          { name: 'endedHow', type: 'select', options: [...SIGN_OUT_KINDS] },
     ],
}
