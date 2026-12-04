import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantManagers } from '@/modules/core/payload'

/** Why a staff device stopped working */
export const DEVICE_END_REASONS = ['exited', 'signedOut', 'signedOutAll'] as const
export type DeviceEndReason = (typeof DEVICE_END_REASONS)[number]

/**
 * Staff devices (Module 12 §3, device list decided 2026-12-04): one row per browser put into staff
 * mode — its branch, a label from the browser ("Chrome · Mac"), who started it and when, when it
 * was last used and who signed in on it last. The device pass (cookie) is only valid while its row
 * is not ended: the owner can sign out one device from Staff. Tenant-scoped (the multi-tenant
 * plugin adds `tenant`). Written only by tok-scan's server; the owner and managers read it.
 */
export const StaffDevices: CollectionConfig = {
     slug: 'staff-devices',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'label',
          defaultColumns: ['label', 'outlet', 'startedAt', 'lastSeenAt', 'endedAt'],
     },
     access: { read: tenantManagers, create: nobody, update: nobody, delete: nobody },
     fields: [
          /** The random id inside the device pass */
          { name: 'deviceId', type: 'text', required: true, unique: true, index: true },
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
          },
          /** "Chrome · Mac", from the browser that started it */
          { name: 'label', type: 'text', required: true, maxLength: 80 },
          { name: 'startedBy', type: 'relationship', relationTo: 'users' },
          { name: 'startedByName', type: 'text', maxLength: 120 },
          { name: 'startedAt', type: 'date', required: true },
          /** Updated at most every few minutes while it is used */
          { name: 'lastSeenAt', type: 'date', index: true },
          /** The last staff member who signed in with their PIN here, and when */
          { name: 'staffName', type: 'text', maxLength: 120 },
          { name: 'staffAt', type: 'date' },
          /** Stopped: Exit staff mode, signed out from Staff, or every device of the branch */
          { name: 'endedAt', type: 'date', index: true },
          { name: 'endedReason', type: 'select', options: [...DEVICE_END_REASONS] },
     ],
}
