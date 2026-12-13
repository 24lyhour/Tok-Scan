import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import { roundQty } from '../logic/stock'
import type {
     StockItemOption,
     StockLocationOption,
     StockMovementRow,
     StockOnHand,
} from '../types/stock'

/** How many ledger lines the Stock tab shows (the full ledger is the Movements tab, later) */
const RECENT = 30

/**
 * Everything the Stock tab shows for this branch: its locations, the organization's items in use,
 * what is on hand (item × location) and the latest ledger lines — read as the signed-in user,
 * filtered by tenant AND outlet explicitly (Module 14 §5.2).
 */
export async function loadStock(
     payload: Payload,
     user: OrgContext['user'],
     scope: { organizationId: number; outletId: number },
): Promise<{
     locations: StockLocationOption[]
     items: StockItemOption[]
     onHand: StockOnHand
     movements: StockMovementRow[]
}> {
     const branch = {
          tenant: { equals: scope.organizationId },
          outlet: { equals: scope.outletId },
     }
     const read = { pagination: false as const, depth: 0, user, overrideAccess: false }
     const [locations, items, levels, movements] = await Promise.all([
          payload.find({
               collection: 'stock-locations',
               where: { ...branch, status: { not_equals: 'archived' } },
               sort: 'createdAt',
               ...read,
          }),
          payload.find({
               collection: 'stock-items',
               where: {
                    tenant: { equals: scope.organizationId },
                    status: { not_equals: 'archived' },
               },
               sort: 'title',
               ...read,
          }),
          payload.find({ collection: 'stock-levels', where: branch, ...read }),
          payload.find({
               collection: 'stock-movements',
               where: branch,
               sort: '-at',
               limit: RECENT,
               ...read,
          }),
     ])
     const onHand: StockOnHand = {}
     for (const l of levels.docs) {
          const item = relationId(l.item)
          const location = relationId(l.location)
          if (!item || !location) continue
          onHand[item] = { ...onHand[item], [location]: l.quantity }
     }
     // This outlet's items (Available in) — and any other still holding stock here or in its recent
     // movements, so nothing on hand disappears from the count
     const moved = new Set(movements.docs.map((mv) => relationId(mv.item)))
     const shown = items.docs.filter(
          (i) =>
               (i.outlets ?? []).some((o) => relationId(o) === scope.outletId) ||
               onHand[i.id] !== undefined ||
               moved.has(i.id),
     )
     return {
          locations: locations.docs.map((l) => ({ id: l.id, name: l.name })),
          items: shown.map((i) => ({
               id: i.id,
               name: i.name,
               baseUnit: i.baseUnit,
               averageCost: i.averageCost,
               minLevel: i.minLevel ?? null,
          })),
          onHand,
          movements: movements.docs.flatMap((mv) => {
               const item = relationId(mv.item)
               const location = relationId(mv.location)
               return item && location
                    ? [
                           {
                                id: mv.id,
                                at: mv.at,
                                kind: mv.kind,
                                item,
                                location,
                                quantity: mv.quantity,
                                reason: mv.reason ?? null,
                                by: mv.by,
                           },
                      ]
                    : []
          }),
     }
}

/**
 * The Stock tab's "All outlets" view: every outlet of the organization as a column, each item's
 * stock there (all its locations added up). Stock levels are readable by every member of the
 * organization; tenant filtered explicitly (Module 14 §5.2). Items: every one in use, with the
 * outlets it is kept at (Available in) so an outlet that never stocks it shows "—", not 0.
 */
export async function loadStockEverywhere(
     payload: Payload,
     user: OrgContext['user'],
     organizationId: number,
): Promise<{
     outlets: StockLocationOption[]
     items: (StockItemOption & { outlets: number[] })[]
     onHand: StockOnHand
}> {
     const tenant = { tenant: { equals: organizationId } }
     const read = { pagination: false as const, depth: 0, user, overrideAccess: false }
     const [outlets, items, levels] = await Promise.all([
          payload.find({
               collection: 'outlets',
               where: tenant,
               sort: 'createdAt',
               select: { name: true },
               pagination: false,
               depth: 0,
               overrideAccess: true,
          }),
          payload.find({
               collection: 'stock-items',
               where: { ...tenant, status: { not_equals: 'archived' } },
               sort: 'title',
               ...read,
          }),
          payload.find({ collection: 'stock-levels', where: tenant, ...read }),
     ])
     const onHand: StockOnHand = {}
     for (const l of levels.docs) {
          const item = relationId(l.item)
          const outlet = relationId(l.outlet)
          if (!item || !outlet) continue
          const at = (onHand[item] ??= {})
          at[outlet] = roundQty((at[outlet] ?? 0) + l.quantity)
     }
     return {
          outlets: outlets.docs.map((o) => ({ id: o.id, name: o.name })),
          items: items.docs.map((i) => ({
               id: i.id,
               name: i.name,
               baseUnit: i.baseUnit,
               averageCost: i.averageCost,
               minLevel: i.minLevel ?? null,
               outlets: (i.outlets ?? []).flatMap((o) => relationId(o) ?? []),
          })),
          onHand,
     }
}
