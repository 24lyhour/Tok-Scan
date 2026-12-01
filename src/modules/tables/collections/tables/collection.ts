import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     enforcePlanLimit,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import { FLOOR, isSeatRotation, TABLE_DEFAULTS, TABLE_LIMITS, TABLE_SHAPES } from './constants'
import { requireSameTenantMenu } from './hooks/require-same-tenant-menu'

/**
 * Tables — one physical table with its own QR code (Module 10, guide p.15).
 * Tenant-scoped (plugin adds `tenant`) AND outlet-scoped. The QR opens
 *   https://<domain>/r/<orgSlug>/t/<label>?k=<qrKey>
 * Regenerating `qrKey` invalidates previously printed codes.
 */
export const Tables: CollectionConfig = {
     slug: 'tables',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'label',
          defaultColumns: ['label', 'zone', 'seats', 'outlet', 'active'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     // Plan limit (free trial: 1 outlet, 5 tables) — also for the API and the Payload admin
     hooks: {
          beforeChange: [requireTenantManager, enforcePlanLimit('tables'), requireSameTenantMenu],
     },
     fields: [
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
               // Only outlets of the table's own organization
               filterOptions: ({ data }) => {
                    const tenant = relationId(data?.tenant as number | { id: number } | undefined)
                    return tenant ? { tenant: { equals: tenant } } : true
               },
          },
          {
               name: 'label',
               type: 'text',
               required: true,
               admin: { description: 'Shown to guests and staff, e.g. T07' },
          },
          { name: 'number', type: 'number', required: true, min: 1 },
          {
               name: 'zone',
               type: 'text',
               defaultValue: TABLE_DEFAULTS.zone,
               maxLength: TABLE_LIMITS.zone,
          },
          {
               name: 'seats',
               type: 'number',
               defaultValue: TABLE_DEFAULTS.seats,
               min: 1,
               max: TABLE_LIMITS.seats,
          },
          {
               name: 'shape',
               type: 'select',
               options: [...TABLE_SHAPES],
               defaultValue: TABLE_DEFAULTS.shape,
          },
          {
               // Which way it faces on the floor plan: 0 · 90 · 180 · 270 (degrees, clockwise)
               name: 'rotation',
               type: 'number',
               defaultValue: 0,
               min: 0,
               max: 270,
               validate: (value: number | null | undefined) =>
                    value == null || isSeatRotation(value) || 'Rotation must be 0, 90, 180 or 270',
          },
          {
               // Where the table stands on the floor plan (/tables). Empty = placed automatically.
               name: 'floor',
               type: 'group',
               admin: { description: 'Position on the floor plan — set by dragging the table' },
               fields: [
                    { name: 'x', type: 'number', min: 0, max: FLOOR.width },
                    { name: 'y', type: 'number', min: 0, max: FLOOR.height },
               ],
          },
          {
               name: 'qrKey',
               type: 'text',
               required: true,
               admin: {
                    readOnly: true,
                    description: 'Secret part of the QR link — regenerate to revoke printed codes',
               },
          },
          { name: 'active', type: 'checkbox', defaultValue: true },
          {
               // Guests at this table always see this menu, whatever the time (none = the menu on
               // now). Set in Menu Management → menu drawer → Tables.
               name: 'menu',
               type: 'relationship',
               relationTo: 'menus',
               index: true,
          },
     ],
}
