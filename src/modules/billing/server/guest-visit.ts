import 'server-only'

import type { Payload } from 'payload'

import { findCurrentVisit } from '@/modules/ordering'
import type { Organization, Outlet, Table, TableSession } from '@/payload-types'

import { readVisitLink } from './visit-link'

/**
 * The visit a guest's phone is looking at: its private link `v` (still works once paid and closed),
 * else the table's current visit. Public read: names the tenant, branch and table (Module 14 §5.2
 * rule 4).
 */
export async function findGuestVisit(
     payload: Payload,
     entry: { organization: Organization; outlet: Outlet; table: Table },
     link: string | undefined,
): Promise<TableSession | null> {
     const { organization, outlet, table } = entry
     const linked = readVisitLink(payload.secret, link)
     if (linked) {
          const { docs } = await payload.find({
               collection: 'table-sessions',
               where: {
                    id: { equals: linked },
                    tenant: { equals: organization.id },
                    outlet: { equals: outlet.id },
                    table: { equals: table.id },
               },
               limit: 1,
               pagination: false,
               depth: 0,
               overrideAccess: true,
          })
          if (docs[0]) return docs[0]
     }
     const { current } = await findCurrentVisit(payload, {
          organizationId: organization.id,
          outletId: outlet.id,
          tableId: table.id,
     })
     return current
}
