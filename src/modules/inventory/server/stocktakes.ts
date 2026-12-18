import 'server-only'

import type { Payload } from 'payload'

import { relationId } from '@/shared/lib/payload'
import { monthAtRestaurant } from '@/shared/lib/time'

import { STOCKTAKE_LIMITS } from '../collections/stocktakes/constants'
import {
     adjustmentLine,
     countDifferences,
     nextReceiptNumber,
     roundQty,
     stocktakePrefix,
} from '../logic/stock'
import { lockedOnHand, type Req, type Scope, type Who, writeMovement } from './stock-writes'

const read = { depth: 0 as const, overrideAccess: true as const }

export type StartStocktakeResult =
     | { ok: true; id: number; number: string }
     | { ok: false; error: 'notFound' | 'alreadyOpen' | 'noItems' | 'generic' }

export type StocktakeResult =
     { ok: true } | { ok: false; error: 'notFound' | 'nothingCounted' | 'generic' }

/** A stocktake of THIS branch that is still counting, or null */
async function openStocktake(payload: Payload, id: number, scope: Scope, req?: Req) {
     const stocktake = await payload
          .findByID({ collection: 'stocktakes', id, ...read, req })
          .catch(() => null)
     return stocktake &&
          relationId(stocktake.tenant) === scope.organizationId &&
          relationId(stocktake.outlet) === scope.outletId &&
          stocktake.status === 'counting'
          ? stocktake
          : null
}

/**
 * Start counting a location of THIS branch (spec §3.7, §4.3): one line per item the location
 * keeps — every item in use available at this branch, plus any other item that has stock there —
 * with what tok-scan expects now. One open count per location. Numbered STK-…. Callers check who
 * may do it.
 */
export async function startStocktake(
     payload: Payload,
     scope: Scope & { organizationCode: string },
     input: { location: number; note: string },
     who: Who,
     now = new Date(),
): Promise<StartStocktakeResult> {
     const location = await payload
          .findByID({ collection: 'stock-locations', id: input.location, ...read })
          .catch(() => null)
     if (
          !location ||
          relationId(location.tenant) !== scope.organizationId ||
          relationId(location.outlet) !== scope.outletId ||
          location.status === 'archived'
     ) {
          return { ok: false, error: 'notFound' }
     }
     const tenant = { tenant: { equals: scope.organizationId } }
     const [open, available, levels] = await Promise.all([
          payload.count({
               collection: 'stocktakes',
               where: {
                    ...tenant,
                    location: { equals: location.id },
                    status: { equals: 'counting' },
               },
               overrideAccess: true,
          }),
          payload.find({
               collection: 'stock-items',
               where: {
                    ...tenant,
                    status: { not_equals: 'archived' },
                    outlets: { in: [scope.outletId] },
               },
               select: { title: true },
               sort: 'title',
               pagination: false,
               ...read,
          }),
          payload.find({
               collection: 'stock-levels',
               where: { ...tenant, location: { equals: location.id } },
               pagination: false,
               ...read,
          }),
     ])
     if (open.totalDocs > 0) return { ok: false, error: 'alreadyOpen' }
     const onHand = new Map(
          levels.docs.flatMap((l) => {
               const item = relationId(l.item)
               return item ? [[item, l.quantity] as const] : []
          }),
     )
     // Items with stock here but no longer available at this branch are counted too
     const ids = [
          ...new Set([
               ...available.docs.map((i) => i.id),
               ...[...onHand].filter(([, q]) => q !== 0).map(([item]) => item),
          ]),
     ].slice(0, STOCKTAKE_LIMITS.lines)
     if (!ids.length) return { ok: false, error: 'noItems' }

     const at = now.toISOString()
     const prefix = stocktakePrefix(scope.organizationCode, monthAtRestaurant(now))
     // A few times: two counts started at once may pick the same number
     for (let attempt = 0; attempt < 3; attempt++) {
          try {
               const { docs: last } = await payload.find({
                    collection: 'stocktakes',
                    where: { ...tenant, number: { contains: prefix } },
                    select: { number: true },
                    sort: '-number',
                    limit: 1,
                    pagination: false,
                    ...read,
               })
               const number = nextReceiptNumber(last[0]?.number, prefix)
               const created = await payload.create({
                    collection: 'stocktakes',
                    data: {
                         tenant: scope.organizationId,
                         outlet: scope.outletId,
                         number,
                         location: location.id,
                         lines: ids.map((item) => ({
                              item,
                              expected: roundQty(onHand.get(item) ?? 0),
                              counted: null,
                         })),
                         status: 'counting',
                         note: input.note || null,
                         startedAt: at,
                         by: who.by,
                         staff: who.staff,
                    },
                    ...read,
               })
               return { ok: true, id: created.id, number }
          } catch (error) {
               if (attempt === 2)
                    payload.logger.error({ err: error, msg: 'Inventory: starting a count failed' })
          }
     }
     return { ok: false, error: 'generic' }
}

/**
 * Save what staff counted so far (the count stays open): each posted item's count, empty = not
 * counted yet. Items not in the stocktake are ignored.
 */
export async function saveStocktakeCounts(
     payload: Payload,
     scope: Scope,
     input: { id: number; counts: { item: number; counted: number | null }[] },
     now = new Date(),
): Promise<StocktakeResult> {
     try {
          const stocktake = await openStocktake(payload, input.id, scope)
          if (!stocktake) return { ok: false, error: 'notFound' }
          const counted = new Map(input.counts.map((c) => [c.item, c.counted]))
          await payload.update({
               collection: 'stocktakes',
               id: stocktake.id,
               data: {
                    lines: (stocktake.lines ?? []).map((l) => {
                         const item = relationId(l.item)!
                         return {
                              item,
                              expected: l.expected,
                              counted: counted.has(item) ? counted.get(item) : (l.counted ?? null),
                         }
                    }),
                    countedAt: now.toISOString(),
               },
               ...read,
          })
          return { ok: true }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Inventory: saving counts failed' })
          return { ok: false, error: 'generic' }
     }
}

/**
 * Complete a count (spec §3.7, §4.3; decided 2026-12-18): every COUNTED item is set to what was
 * counted — its level locked and compared with what is on hand NOW, so a sale during the count is
 * not taken twice — one `adjust` ledger line per difference (`opening` the first time an item is
 * stocked there), at the item's average cost, reason = the STK number. Items not counted don't
 * change. The stocktake keeps what was expected, counted and the difference. All saved or nothing.
 */
export async function completeStocktake(
     payload: Payload,
     scope: Scope,
     id: number,
     who: Who,
     now = new Date(),
): Promise<StocktakeResult> {
     for (let attempt = 0; attempt < 2; attempt++) {
          const transactionID = await payload.db.beginTransaction()
          const req = transactionID != null ? { transactionID } : undefined
          const rollback = async () => {
               if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
          }
          try {
               const stocktake = await openStocktake(payload, id, scope, req)
               const location = stocktake ? relationId(stocktake.location) : null
               if (!stocktake || !location) {
                    await rollback()
                    return { ok: false, error: 'notFound' }
               }
               const lines = (stocktake.lines ?? []).flatMap((l) => {
                    const item = relationId(l.item)
                    return item ? [{ item, expected: l.expected, counted: l.counted ?? null }] : []
               })
               const counted = lines.filter((l) => l.counted !== null)
               if (!counted.length) {
                    await rollback()
                    return { ok: false, error: 'nothingCounted' }
               }
               const { docs: items } = await payload.find({
                    collection: 'stock-items',
                    where: { id: { in: counted.map((l) => l.item) } },
                    pagination: false,
                    ...read,
                    req,
               })
               const cost = new Map(items.map((i) => [i.id, i.averageCost]))
               // Locked: a sale meanwhile waits, so the difference is taken from the real number
               const onHand = new Map<number, number>()
               const never = new Set<number>()
               for (const l of counted) {
                    const quantity = await lockedOnHand(payload, req, l.item, location)
                    if (quantity === null) never.add(l.item)
                    onHand.set(l.item, quantity ?? 0)
               }
               const result = countDifferences(counted, onHand, cost)
               const at = now.toISOString()
               for (const d of result.lines) {
                    const line = adjustmentLine('count', d.counted, d.expected, never.has(d.item))
                    if (!line) continue
                    await writeMovement(payload, req, {
                         scope,
                         item: { id: d.item },
                         unitCost: cost.get(d.item) ?? 0,
                         location,
                         kind: line.kind,
                         quantity: line.quantity,
                         reason: stocktake.number,
                         who,
                         at,
                    })
               }
               const byItem = new Map(result.lines.map((d) => [d.item, d]))
               await payload.update({
                    collection: 'stocktakes',
                    id: stocktake.id,
                    data: {
                         lines: lines.map((l) => {
                              const d = byItem.get(l.item)
                              return d
                                   ? {
                                          item: l.item,
                                          expected: d.expected,
                                          counted: d.counted,
                                          difference: d.difference,
                                          unitCost: cost.get(l.item) ?? 0,
                                     }
                                   : { item: l.item, expected: l.expected, counted: null }
                         }),
                         status: 'completed',
                         value: result.value,
                         completedAt: at,
                         completedBy: who.by,
                         completedStaff: who.staff,
                    },
                    ...read,
                    req,
               })
               if (transactionID != null) await payload.db.commitTransaction(transactionID)
               return { ok: true }
          } catch (error) {
               await rollback()
               if (attempt === 1)
                    payload.logger.error({
                         err: error,
                         msg: 'Inventory: completing a count failed',
                    })
          }
     }
     return { ok: false, error: 'generic' }
}

/** Close a count without changing stock (counted on the wrong day, wrong location…). */
export async function cancelStocktake(
     payload: Payload,
     scope: Scope,
     id: number,
): Promise<StocktakeResult> {
     try {
          const stocktake = await openStocktake(payload, id, scope)
          if (!stocktake) return { ok: false, error: 'notFound' }
          await payload.update({
               collection: 'stocktakes',
               id: stocktake.id,
               data: { status: 'cancelled' },
               ...read,
          })
          return { ok: true }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Inventory: cancelling a count failed' })
          return { ok: false, error: 'generic' }
     }
}
