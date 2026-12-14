import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { tenantsArrayField } from '@payloadcms/plugin-multi-tenant/fields'
import type { MultiTenantPluginConfig } from '@payloadcms/plugin-multi-tenant/types'
import type { ArrayField, Plugin } from 'payload'

import {
     isSuperAdmin,
     ORG_ROLES,
     refuseLockedApiWrites,
     superAdminOnly,
} from '@/modules/core/payload'

/** Tenant-scoped collections: slug → plugin options ({} = defaults) */
export type TenantScoped = NonNullable<MultiTenantPluginConfig['collections']>

/**
 * `users.tenants[]`: the organizations an owner/staff member belongs to, one row per membership with
 * an `orgRole`. Only tok-scan staff can change it through the API (onboarding sets it in server code).
 * Added to `users` here, not by the plugin: the plugin would put it on Payload's admin login table,
 * which is `admins` (tok-scan staff, who belong to no organization).
 */
export const membershipsField = (): ArrayField =>
     tenantsArrayField({
          tenantsCollectionSlug: 'organizations',
          arrayFieldAccess: { create: superAdminOnly, update: superAdminOnly },
          rowFields: [
               {
                    name: 'orgRole',
                    type: 'select',
                    required: true,
                    defaultValue: 'member',
                    options: [...ORG_ROLES],
               },
          ],
     })

/**
 * Payload multi-tenant plugin: Organization = tenant (Module 14 §3, §5).
 * - Adds `tenant` (→ organizations) to every collection in `scoped`, and limits queries to the
 *   signed-in owner's organizations (read from `users.tenants[]`, see membershipsField)
 * - tok-scan staff (the `admins` table) see every organization
 * Role checks inside an organization: core/access.ts.
 */
export function tenancyPlugin(scoped: TenantScoped): Plugin {
     return multiTenantPlugin({
          tenantsSlug: 'organizations',
          // Never cascade-delete financial data: organizations are closed, not deleted
          cleanupAfterTenantDelete: false,
          userHasAccessToAllTenants: (user) => isSuperAdmin(user as { collection?: string }),
          // users.tenants[] comes from membershipsField (on `users`, not the admin login table)
          tenantsArrayField: { includeDefaultField: false },
          // The plugin lets only its admin login table (`admins`) write a document's `tenant`, which
          // would stop owners (`users`) from creating anything in their own restaurant. Any
          // signed-in account may write it; the plugin's validation still accepts only the owner's
          // own organizations (staff: any), and `requireTenantManager` checks the role.
          tenantField: {
               access: {
                    create: ({ req }) => Boolean(req.user),
                    update: ({ req }) => Boolean(req.user),
               },
          },
          collections: scoped,
     })
}

/**
 * A restaurant whose plan is locked (core/plans.ts) can't write through Payload's API: every
 * tenant-scoped collection gets core's `refuseLockedApiWrites` (server actions are refused by
 * `getWritableOrgContext`). After `tenancyPlugin`, so it sees the final collections.
 */
export function planLockPlugin(scoped: TenantScoped): Plugin {
     return (config) => ({
          ...config,
          collections: (config.collections ?? []).map((collection) =>
               collection.slug in scoped
                    ? {
                           ...collection,
                           hooks: {
                                ...collection.hooks,
                                beforeOperation: [
                                     ...(collection.hooks?.beforeOperation ?? []),
                                     refuseLockedApiWrites,
                                ],
                           },
                      }
                    : collection,
          ),
     })
}
