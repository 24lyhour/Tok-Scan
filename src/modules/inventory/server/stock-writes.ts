/**
 * The stock ledger's writes (Module 17 spec §3.3) — the only code that writes stock movements and
 * levels. No `server-only` marker on purpose: the orders collection's hook (sales deduction) runs
 * it, and Payload's own tools (types, migrations) load every collection hook. Still server code:
 * nothing here is imported by a browser file.
 */
import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload, PayloadRequest } from 'payload'

import { relationId } from '@/shared/lib/payload'

import type { StockMovementKind } from '../collections/stock-movements/constants'
import { roundQty, stockUsed } from '../logic/stock'

export type Scope = { organizationId: number; outletId: number }
export type Who = { by: string; staff: number | null }
export type Req = Partial<PayloadRequest> | undefined

/** The database session of the caller's transaction (`req`), or the plain connection */
async function sessionOf(payload: Payload, req: Req) {
     const db = payload.db as unknown as PostgresAdapter
     const id = req?.transactionID != null ? await req.transactionID : undefined
     return (id != null && db.sessions[String(id)]?.db) || db.drizzle
}

/**
 * One ledger line and its stock level, inside the caller's transaction (`req`): the movement at the
 * item's average cost, then the level — added to IN the database (`quantity = quantity + n`, created
 * the first time), never read-then-written, so two sales at the same moment can't overwrite each
 * other (fixed 2026-12-11). The only place stock changes (Module 17 spec §3.3).
 */
export async function writeMovement(
     payload: Payload,
     req: Req,
     line: {
          scope: Scope
          item: { id: number }
          /** USD per base unit it moved at: the average cost, or a receipt's own cost */
          unitCost: number
          location: number
          kind: StockMovementKind
          quantity: number
          reason: string | null
          who: Who
          at: string
          /** A sale or its return: the order */
          order?: number
     },
) {
     await payload.create({
          collection: 'stock-movements',
          data: {
               tenant: line.scope.organizationId,
               outlet: line.scope.outletId,
               item: line.item.id,
               location: line.location,
               kind: line.kind,
               quantity: line.quantity,
               unitCost: line.unitCost,
               reason: line.reason,
               order: line.order ?? null,
               by: line.who.by,
               staff: line.who.staff,
               at: line.at,
          },
          depth: 0,
          overrideAccess: true,
          req,
     })
     const db = await sessionOf(payload, req)
     // One row per item × location (unique index item_location_idx): add to it, or create it
     await db.execute(sql`
          INSERT INTO stock_levels (tenant_id, outlet_id, item_id, location_id, quantity)
          VALUES (${line.scope.organizationId}, ${line.scope.outletId}, ${line.item.id},
               ${line.location}, ${roundQty(line.quantity)})
          ON CONFLICT (item_id, location_id) DO UPDATE
          SET quantity = round(stock_levels.quantity + excluded.quantity, 3), updated_at = now()
     `)
}

/**
 * What a location has of an item, LOCKED until the caller's transaction ends (a count must compare
 * with the real number: another sale waits instead of slipping in between). null = never counted.
 */
export async function lockedOnHand(
     payload: Payload,
     req: Req,
     item: number,
     location: number,
): Promise<number | null> {
     const db = await sessionOf(payload, req)
     const result = await db.execute(sql`
          SELECT quantity FROM stock_levels
          WHERE item_id = ${item} AND location_id = ${location}
          FOR UPDATE
     `)
     const row = result.rows[0] as { quantity: string | number } | undefined
     return row ? Number(row.quantity) : null
}

/** An order as the sales deduction reads it (from the orders collection's hook) */
export type SoldOrder = {
     id: number
     number: string
     tenant: number
     outlet: number
     items: { product: number | null; quantity: number }[]
     /** Who served it (the last activity line), for the ledger */
     by: string
     staff: number | null
}

/**
 * A dish sold (spec §4.4): the order reached the guest, so each dish's recipe comes out of the
 * branch's sales location — one `sale` line per stock item, at its average cost, naming the order.
 * Runs inside the order's own update (`req`, the orders collection's hook): the order is served and
 * its stock taken together, or neither. Never twice for one order; nothing without a sales location
 * or recipes; stock may go below zero (a sale is never refused for stock).
 */
export async function takeSoldStock(
     payload: Payload,
     order: SoldOrder,
     req: Req,
     now = new Date(),
): Promise<void> {
     const products = [...new Set(order.items.flatMap((l) => (l.product ? [l.product] : [])))]
     if (!products.length) return
     const read = { pagination: false as const, depth: 0, overrideAccess: true, req }
     const [done, locations, recipes] = await Promise.all([
          payload.count({
               collection: 'stock-movements',
               where: { order: { equals: order.id }, kind: { equals: 'sale' } },
               overrideAccess: true,
               req,
          }),
          payload.find({
               collection: 'stock-locations',
               where: {
                    tenant: { equals: order.tenant },
                    outlet: { equals: order.outlet },
                    salesDefault: { equals: true },
                    status: { not_equals: 'archived' },
               },
               limit: 1,
               ...read,
          }),
          payload.find({
               collection: 'recipes',
               where: { tenant: { equals: order.tenant }, product: { in: products } },
               ...read,
          }),
     ])
     const location = locations.docs[0]
     if (done.totalDocs > 0 || !location || !recipes.docs.length) return
     const byProduct = new Map(
          recipes.docs.flatMap((r) => {
               const product = relationId(r.product)
               const lines = (r.lines ?? []).flatMap((l) => {
                    const item = relationId(l.item)
                    return item ? [{ item, quantity: l.quantity }] : []
               })
               return product ? [[product, lines] as const] : []
          }),
     )
     const used = stockUsed(order.items, byProduct)
     if (!used.size) return
     const { docs: items } = await payload.find({
          collection: 'stock-items',
          where: { tenant: { equals: order.tenant }, id: { in: [...used.keys()] } },
          ...read,
     })
     for (const item of items) {
          const quantity = used.get(item.id) ?? 0
          if (quantity <= 0) continue
          await writeMovement(payload, req, {
               scope: { organizationId: order.tenant, outletId: order.outlet },
               item: { id: item.id },
               unitCost: item.averageCost,
               location: location.id,
               kind: 'sale',
               quantity: -quantity,
               reason: order.number,
               who: { by: order.by, staff: order.staff },
               at: now.toISOString(),
               order: order.id,
          })
     }
}

/**
 * A sold order voided (spec §4.4): what its sale took goes back where it came from, at the same
 * cost — one `sale_return` line per `sale` line, inside the void's own update (`req`). Never twice.
 */
export async function returnSoldStock(
     payload: Payload,
     order: SoldOrder,
     req: Req,
     now = new Date(),
): Promise<void> {
     const { docs: lines } = await payload.find({
          collection: 'stock-movements',
          where: { order: { equals: order.id }, kind: { in: ['sale', 'sale_return'] } },
          pagination: false,
          depth: 0,
          overrideAccess: true,
          req,
     })
     const sales = lines.filter((l) => l.kind === 'sale')
     if (!sales.length || lines.some((l) => l.kind === 'sale_return')) return
     for (const sale of sales) {
          const item = relationId(sale.item)
          const location = relationId(sale.location)
          if (!item || !location) continue
          await writeMovement(payload, req, {
               scope: { organizationId: order.tenant, outletId: order.outlet },
               item: { id: item },
               unitCost: sale.unitCost,
               location,
               kind: 'sale_return',
               quantity: -sale.quantity,
               reason: order.number,
               who: { by: order.by, staff: order.staff },
               at: now.toISOString(),
               order: order.id,
          })
     }
}
