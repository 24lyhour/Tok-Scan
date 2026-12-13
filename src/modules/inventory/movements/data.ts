import 'server-only'

import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload, Where } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import {
     STOCK_MOVEMENT_KINDS,
     type StockMovementKind,
} from '../collections/stock-movements/constants'
import type {
     MovementSums,
     StockItemOption,
     StockLocationOption,
     StockMovementRow,
} from '../types/stock'
import { MOVEMENT_TABS, MOVEMENTS_PER_PAGE, type MovementTab, type MovementsFilter } from './query'

/**
 * The Movements tab (Module 17 spec §6): this branch's stock ledger, newest first — by kind (with a
 * count per kind), location, item and a search in the reason (receipt or order number) — a page at a
 * time. Read as the signed-in user, tenant and outlet filtered explicitly (Module 14 §5.2). Archived
 * items and locations still name their old lines.
 */
export async function loadMovements(
     payload: Payload,
     user: OrgContext['user'],
     scope: { organizationId: number; outletId: number },
     filter: MovementsFilter,
): Promise<{
     movements: StockMovementRow[]
     items: StockItemOption[]
     locations: StockLocationOption[]
     counts: Record<MovementTab, number>
     total: number
     pages: number
     sums: MovementSums
}> {
     const branch = { tenant: { equals: scope.organizationId }, outlet: { equals: scope.outletId } }
     const narrowed: Where = {
          ...branch,
          ...(filter.location ? { location: { equals: filter.location } } : {}),
          ...(filter.item ? { item: { equals: filter.item } } : {}),
          ...(filter.q ? { reason: { like: filter.q } } : {}),
     }
     const read = { depth: 0, user, overrideAccess: false }
     const countOf = (kind: StockMovementKind | null) =>
          payload
               .count({
                    collection: 'stock-movements',
                    where: kind ? { ...narrowed, kind: { equals: kind } } : narrowed,
                    user,
                    overrideAccess: false,
               })
               .then((r) => r.totalDocs)
     const [movements, items, locations, sums, ...counts] = await Promise.all([
          payload.find({
               collection: 'stock-movements',
               where:
                    filter.tab === 'all' ? narrowed : { ...narrowed, kind: { equals: filter.tab } },
               sort: '-at',
               limit: MOVEMENTS_PER_PAGE,
               page: filter.page,
               ...read,
          }),
          payload.find({
               collection: 'stock-items',
               where: { tenant: { equals: scope.organizationId } },
               sort: 'title',
               pagination: false,
               ...read,
          }),
          payload.find({
               collection: 'stock-locations',
               where: branch,
               sort: 'createdAt',
               pagination: false,
               ...read,
          }),
          sumMovements(payload, scope, filter),
          countOf(null),
          ...STOCK_MOVEMENT_KINDS.map(countOf),
     ])
     return {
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
                                unitCost: mv.unitCost,
                                reason: mv.reason ?? null,
                                by: mv.by,
                           },
                      ]
                    : []
          }),
          items: items.docs.map((i) => ({
               id: i.id,
               name: i.name,
               baseUnit: i.baseUnit,
               averageCost: i.averageCost,
               minLevel: i.minLevel ?? null,
          })),
          locations: locations.docs.map((l) => ({ id: l.id, name: l.name })),
          counts: Object.fromEntries(MOVEMENT_TABS.map((t, i) => [t, counts[i] ?? 0])) as Record<
               MovementTab,
               number
          >,
          total: movements.totalDocs,
          pages: movements.totalPages,
          sums,
     }
}

/**
 * The Movements totals in ONE aggregate statement: Payload has no SUM, and reading every line of a
 * busy ledger to add it up would be slow. The same filters as the list: tenant and outlet always,
 * then kind, location, item and each word of the search in the reason (like Payload's `like`).
 */
async function sumMovements(
     payload: Payload,
     scope: { organizationId: number; outletId: number },
     filter: MovementsFilter,
): Promise<MovementSums> {
     const db = (payload.db as unknown as PostgresAdapter).drizzle
     const words = filter.q.split(/\s+/).filter(Boolean)
     const where = [
          sql`"tenant_id" = ${scope.organizationId}`,
          sql`"outlet_id" = ${scope.outletId}`,
          ...(filter.tab === 'all' ? [] : [sql`"kind" = ${filter.tab}`]),
          ...(filter.location ? [sql`"location_id" = ${filter.location}`] : []),
          ...(filter.item ? [sql`"item_id" = ${filter.item}`] : []),
          ...words.map((w) => sql`"reason" ILIKE ${`%${w}%`}`),
     ]
     const result = await db.execute(sql`
          SELECT
               COALESCE(SUM("quantity" * "unit_cost"), 0) AS "value",
               COALESCE(SUM("quantity"), 0) AS "quantity"
          FROM "stock_movements"
          WHERE ${sql.join(where, sql` AND `)}
     `)
     const row = (result as unknown as { rows: { value: unknown; quantity: unknown }[] }).rows[0]
     return { value: Number(row?.value ?? 0), quantity: Number(row?.quantity ?? 0) }
}
