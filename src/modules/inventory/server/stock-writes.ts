/**
 * The stock ledger's writes (Module 17 spec §3.3) — the only code that writes stock movements and
 * levels. No `server-only` marker on purpose: the orders collection's hook (sales deduction) runs
 * it, and Payload's own tools (types, migrations) load every collection hook. Still server code:
 * nothing here is imported by a browser file.
 */
import type { Payload, PayloadRequest } from 'payload'

import { relationId } from '@/shared/lib/payload'

import type { StockMovementKind } from '../collections/stock-movements/constants'
import { roundQty, stockUsed } from '../logic/stock'

export type Scope = { organizationId: number; outletId: number }
export type Who = { by: string; staff: number | null }
export type Req = Partial<PayloadRequest> | undefined

/**
 * One ledger line and its stock level, inside the caller's transaction (`req`): the movement at the
 * item's average cost, then the level (created the first time). The only place stock changes
 * (Module 17 spec §3.3) — receipts, transfers and sales will call it too.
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
          level: { id: number; quantity: number } | null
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
     const quantity = roundQty((line.level?.quantity ?? 0) + line.quantity)
     if (line.level) {
          await payload.update({
               collection: 'stock-levels',
               id: line.level.id,
               data: { quantity },
               depth: 0,
               overrideAccess: true,
               req,
          })
     } else {
          await payload.create({
               collection: 'stock-levels',
               data: {
                    tenant: line.scope.organizationId,
                    outlet: line.scope.outletId,
                    item: line.item.id,
                    location: line.location,
                    quantity,
               },
               depth: 0,
               overrideAccess: true,
               req,
          })
     }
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
               level: await levelOf(payload, req, item.id, location.id),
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
               level: await levelOf(payload, req, item, location),
               order: order.id,
          })
     }
}

/** The stock level of an item at a location (inside the transaction) */
export async function levelOf(payload: Payload, req: Req, item: number, location: number) {
     const { docs } = await payload.find({
          collection: 'stock-levels',
          where: { item: { equals: item }, location: { equals: location } },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
          req,
     })
     return docs[0] ? { id: docs[0].id, quantity: docs[0].quantity } : null
}
