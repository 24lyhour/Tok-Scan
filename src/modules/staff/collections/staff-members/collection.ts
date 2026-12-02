import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     nobody,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import { STAFF_MEMBER_LIMITS, STAFF_ROLES } from './constants'
import { staffRules } from './hooks/staff-rules'

/**
 * Staff members (Module 12, guide p.17): name, role, branch, the shift they work, whether their
 * time follows it (auto) and a 4-digit PIN for staff mode. Outlet-scoped. Never deleted — their
 * name stays on orders and shift reports: the owner switches them off (`active`). The PIN itself is
 * never stored, only `pinDigest` (an HMAC of branch + PIN, see server/pin.ts), unique per branch.
 */
export const StaffMembers: CollectionConfig = {
     slug: 'staff-members',
     typescript: { interface: 'StaffMember' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'name',
          defaultColumns: ['name', 'role', 'outlet', 'autoClock', 'active'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: nobody,
     },
     hooks: { beforeChange: [requireTenantManager, staffRules] },
     // A PIN signs in one person in a branch
     indexes: [{ fields: ['outlet', 'pinDigest'], unique: true }],
     fields: [
          { name: 'name', type: 'text', required: true, maxLength: STAFF_MEMBER_LIMITS.name },
          {
               name: 'role',
               type: 'select',
               required: true,
               defaultValue: 'waiter',
               options: [...STAFF_ROLES],
               index: true,
          },
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
               filterOptions: ({ data }) => {
                    const tenant = relationId(data?.tenant as number | { id: number } | undefined)
                    return tenant ? { tenant: { equals: tenant } } : true
               },
          },
          {
               // The shift they work (a key of the branch's shifts); '' = none — then the time is
               // always clocked by hand
               name: 'shiftKey',
               type: 'text',
               maxLength: STAFF_MEMBER_LIMITS.shiftKey,
          },
          {
               name: 'autoClock',
               type: 'checkbox',
               defaultValue: true,
               admin: { description: 'On: their time follows their shift. Off: Clock in / out.' },
          },
          { name: 'active', type: 'checkbox', defaultValue: true, index: true },
          {
               name: 'pinDigest',
               type: 'text',
               required: true,
               hidden: true,
               access: { read: nobody },
          },
          { name: 'lastActiveAt', type: 'date', admin: { readOnly: true } },
     ],
}
