import 'server-only'

import type { Payload } from 'payload'

import { availableIn } from '@/modules/core/payload'
import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import type { StockItemRow } from '../types/stock-item'

/**
 * The organization's stock items in use (archived ones hidden), by name — read as the signed-in
 * user (access rules apply) and filtered by tenant explicitly (Module 14 §5.2). With an outlet:
 * only the items it keeps (Available in); null = every outlet's.
 */
export async function loadStockItems(
     payload: Payload,
     user: OrgContext['user'],
     organizationId: number,
     outletId: number | null,
): Promise<StockItemRow[]> {
     const { docs } = await payload.find({
          collection: 'stock-items',
          where: {
               tenant: { equals: organizationId },
               status: { not_equals: 'archived' },
               ...(outletId === null ? {} : availableIn(outletId)),
          },
          sort: 'title',
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return docs.map(
          ({
               id,
               name,
               sku,
               group,
               baseUnit,
               buyUnit,
               buyFactor,
               averageCost,
               minLevel,
               status,
               outlets,
          }) => ({
               id,
               name,
               sku,
               group: relationId(group) ?? null,
               baseUnit,
               buyUnit,
               buyFactor,
               averageCost,
               minLevel,
               status,
               outlets: (outlets ?? []).map((o) => relationId(o)).filter((o) => o !== undefined),
          }),
     )
}
