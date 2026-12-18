import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import { loadStockGroupOptions } from '../stock-groups/data'
import type { StockOnHand } from '../types/stock'
import type { StocktakeRow, StocktakesData } from '../types/stocktake'

/** The latest stocktakes the tab lists (paged in the table) */
const SHOWN = 300

/**
 * The Stocktakes tab: this branch's counts (newest first), its locations (archived ones only to
 * name old counts), every item of the organization with its group, the groups, and this branch's
 * stock now (the review compares the counts with it). Read as the signed-in user, tenant and outlet
 * filtered explicitly (Module 14 §5.2).
 */
export async function loadStocktakes(
     payload: Payload,
     user: OrgContext['user'],
     scope: { organizationId: number; outletId: number },
): Promise<StocktakesData> {
     const tenant = { tenant: { equals: scope.organizationId } }
     const here = { ...tenant, outlet: { equals: scope.outletId } }
     const read = { pagination: false as const, depth: 0, user, overrideAccess: false }
     const [stocktakes, locations, items, levels, groups] = await Promise.all([
          payload.find({
               collection: 'stocktakes',
               where: here,
               sort: '-startedAt',
               limit: SHOWN,
               ...read,
          }),
          payload.find({ collection: 'stock-locations', where: here, sort: 'createdAt', ...read }),
          payload.find({ collection: 'stock-items', where: tenant, sort: 'title', ...read }),
          payload.find({ collection: 'stock-levels', where: here, ...read }),
          loadStockGroupOptions(payload, user, scope.organizationId),
     ])
     const onHand: StockOnHand = {}
     for (const l of levels.docs) {
          const item = relationId(l.item)
          const location = relationId(l.location)
          if (item && location) onHand[item] = { ...onHand[item], [location]: l.quantity }
     }
     return {
          stocktakes: stocktakes.docs.map((s): StocktakeRow => ({
               id: s.id,
               number: s.number,
               status: s.status,
               location: relationId(s.location) ?? 0,
               note: s.note ?? null,
               startedAt: s.startedAt,
               by: s.by,
               countedAt: s.countedAt ?? null,
               completedAt: s.completedAt ?? null,
               completedBy: s.completedBy ?? null,
               value: s.value ?? null,
               lines: (s.lines ?? []).map((l) => ({
                    item: relationId(l.item) ?? 0,
                    expected: l.expected,
                    counted: l.counted ?? null,
                    difference: l.difference ?? null,
                    unitCost: l.unitCost ?? null,
               })),
          })),
          locations: locations.docs.map((l) => ({
               id: l.id,
               name: l.name,
               archived: l.status === 'archived',
          })),
          items: items.docs.map((i) => ({
               id: i.id,
               name: i.name,
               baseUnit: i.baseUnit,
               averageCost: i.averageCost,
               minLevel: i.minLevel ?? null,
               group: relationId(i.group) ?? null,
          })),
          groups,
          onHand,
     }
}
