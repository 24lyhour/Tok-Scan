/**
 * Tenancy data (Payload collections). Add a collection here and it is registered everywhere.
 *
 *   users/          people who log in (owner, staff, tok-scan staff)
 *   organizations/  the tenant: one restaurant business
 *   outlets/        branches of an organization
 *   staff-devices/  browsers in staff mode (the device list on Staff)
 */
import type { CollectionConfig } from 'payload'

import { Organizations } from './organizations/collection'
import { Outlets } from './outlets/collection'
import { StaffDevices } from './staff-devices/collection'
import { Users } from './users/collection'

export const tenancyCollections: CollectionConfig[] = [Users, Organizations, Outlets, StaffDevices]

/** Collections the multi-tenant plugin scopes to an organization (adds a `tenant` field). */
export const tenancyTenantScoped = { outlets: {}, 'staff-devices': {} }

export { Organizations, Outlets, StaffDevices, Users }
