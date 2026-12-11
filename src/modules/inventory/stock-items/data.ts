import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import type { StockItemRow } from '../types/stock-item'

/**
 * The organization's stock items in use (archived ones hidden), by name — read as the signed-in
 * user (access rules apply) and filtered by tenant explicitly (Module 14 §5.2).
 */
export async function loadStockItems(
     payload: Payload,
     user: OrgContext['user'],
     organizationId: number,
): Promise<StockItemRow[]> {
     const { docs } = await payload.find({
          collection: 'stock-items',
          where: { tenant: { equals: organizationId }, status: { not_equals: 'archived' } },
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
          }),
     )
}
