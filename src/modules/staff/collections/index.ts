/** Staff data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { StaffMembers } from './staff-members/collection'
import { StaffShifts } from './staff-shifts/collection'
import { StaffSignIns } from './staff-sign-ins/collection'

export const staffCollections: CollectionConfig[] = [StaffMembers, StaffShifts, StaffSignIns]

/** Outlet-level: the multi-tenant plugin adds `tenant` and scopes every read and write. */
export const staffTenantScoped = {
     'staff-members': {},
     'staff-shifts': {},
     'staff-sign-ins': {},
}

export { StaffMembers, StaffShifts, StaffSignIns }
