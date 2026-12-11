import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'

import type { StockLocationRow } from '../types/stock-location'

/**
 * This branch's stock locations in use (archived ones hidden), in the order they were added — read
 * as the signed-in user and filtered by tenant AND outlet explicitly (Module 14 §5.2).
 */
export async function loadStockLocations(
     payload: Payload,
     user: OrgContext['user'],
     scope: { organizationId: number; outletId: number },
): Promise<StockLocationRow[]> {
     const { docs } = await payload.find({
          collection: 'stock-locations',
          where: {
               tenant: { equals: scope.organizationId },
               outlet: { equals: scope.outletId },
               status: { not_equals: 'archived' },
          },
          sort: 'createdAt',
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return docs.map(({ id, name, kind, salesDefault, status }) => ({
          id,
          name,
          kind,
          salesDefault: salesDefault ?? false,
          status,
     }))
}
