import 'server-only'

import type { Payload } from 'payload'
import { cache } from 'react'

import { planLockNow } from '@/modules/core/payload'
import type { Organization, Outlet, Table } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

/** Restaurants that can't serve guests (the console sets these) */
const UNAVAILABLE_ORG: readonly Organization['status'][] = ['suspended', 'closed']
/** Branches that can't serve guests (closed for now, or archived) */
const UNAVAILABLE_OUTLET: readonly Outlet['status'][] = ['temporarily_closed', 'archived']

export type TableEntry =
     /** No restaurant with this address → 404 */
     | { kind: 'notFound' }
     /** The restaurant exists but the code is old, copied wrong or from another table */
     | { kind: 'invalid'; organization: Organization }
     /**
      * Restaurant suspended or closed, its plan locked (ran out + grace days), or this branch
      * closed: guests can't use it
      */
     | { kind: 'unavailable'; organization: Organization }
     | { kind: 'ok'; organization: Organization; outlet: Outlet; table: Table }

/**
 * Who a table QR code belongs to: /r/{orgSlug}/t/{label}?k={qrKey}. The secret key decides the
 * table (labels repeat across branches; regenerating the key revokes printed codes); the label in
 * the URL must match too. Public read without a user, so every query names its tenant
 * explicitly (docs/modules/14-organization-tenant.md §5.2 rule 4, §6.2).
 */
export function findTableEntry(
     payload: Payload,
     { orgSlug, label, key }: { orgSlug: string; label: string; key: string | undefined },
): Promise<TableEntry> {
     return findTableEntryOnce(payload, orgSlug, label, key)
}

/**
 * Once per request (React `cache`): the page title and the page itself both need it. Plain
 * arguments, so the same table matches. `pagination: false`: one query each, no count.
 */
const findTableEntryOnce = cache(async function findTableEntryUncached(
     payload: Payload,
     orgSlug: string,
     label: string,
     key: string | undefined,
): Promise<TableEntry> {
     const { docs: orgs } = await payload.find({
          collection: 'organizations',
          where: { slug: { equals: orgSlug } },
          limit: 1,
          pagination: false,
          depth: 1,
          overrideAccess: true,
     })
     const organization = orgs[0]
     if (!organization) return { kind: 'notFound' }
     // Plan locked (trial / paid period ended, grace days over): no ordering until it pays
     if (
          UNAVAILABLE_ORG.includes(organization.status) ||
          (await planLockNow(payload, organization))?.kind === 'locked'
     ) {
          return { kind: 'unavailable', organization }
     }
     if (!key) return { kind: 'invalid', organization }

     const { docs: tables } = await payload.find({
          collection: 'tables',
          where: {
               tenant: { equals: organization.id },
               qrKey: { equals: key },
               label: { equals: label },
               active: { not_equals: false },
          },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const table = tables[0]
     const outletId = relationId(table?.outlet)
     if (!table || outletId === undefined) return { kind: 'invalid', organization }

     const { docs: outlets } = await payload.find({
          collection: 'outlets',
          where: { id: { equals: outletId }, tenant: { equals: organization.id } },
          limit: 1,
          pagination: false,
          depth: 1,
          overrideAccess: true,
     })
     const outlet = outlets[0]
     if (!outlet) return { kind: 'invalid', organization }
     if (UNAVAILABLE_OUTLET.includes(outlet.status)) return { kind: 'unavailable', organization }
     return { kind: 'ok', organization, outlet, table }
})
