/**
 * Edit on the POS ticket, before the charge (decision 2026-12-04): − qty + on each dish already
 * sent, 0 takes it off. Pure, shared by the editor and the server (which plans again from a fresh
 * bill).
 * - Fewer: taken from orders the kitchen hasn't started first (newest first), then from started
 *   ones — those need a reason and a manager's approval (decision #17).
 * - More: added to the newest order the kitchen hasn't started; none → add it from the menu (a new
 *   order for the kitchen).
 */
import { ORDER_LIMITS, type OrderStatus } from '@/modules/ordering/rules'

import type { BillLine, BillPart } from './bill'

/** Waiting for the kitchen: changed freely */
const NOT_STARTED: readonly OrderStatus[] = ['pending', 'confirmed']

/**
 * Has the kitchen started on it (or served it)? Never for a sale with no table not paid yet
 * (`payFirst`): the kitchen gets it only once it is paid.
 */
export const isStarted = (status: OrderStatus, payFirst: boolean) =>
     !payFirst && !NOT_STARTED.includes(status)

/** A line as the editor saw it — the server refuses when the bill has changed since */
export const partsKey = (parts: readonly BillPart[]) =>
     parts.map((p) => `${p.order}:${p.item}:${p.quantity}`).join(',')

/** The bill's dishes as they are: new data → a fresh editor (its React key) */
export const linesKey = (lines: readonly BillLine[]) =>
     lines.map((line) => partsKey(line.parts)).join('|')

/** The newest order item still open to more (not started, below the per-line limit) */
function openPart(parts: readonly BillPart[], payFirst: boolean) {
     return [...parts].reverse().find((p) => !isStarted(p.status, payFirst))
}

/** The most the line can go up to here */
export function maxQuantity(parts: readonly BillPart[], payFirst: boolean): number {
     const sent = parts.reduce((sum, p) => sum + p.quantity, 0)
     const open = openPart(parts, payFirst)
     return open ? sent + ORDER_LIMITS.quantity - open.quantity : sent
}

export type ItemChange = { order: number; item: number; quantity: number }

/**
 * The order items to change for one line to become `target`, and whether any started dish is
 * taken off (approval) — or null when `target` can't be reached here.
 */
export function planLine(
     parts: readonly BillPart[],
     target: number,
     payFirst: boolean,
): { changes: ItemChange[]; started: boolean } | null {
     const sent = parts.reduce((sum, p) => sum + p.quantity, 0)
     if (!Number.isInteger(target) || target < 0 || target > maxQuantity(parts, payFirst)) {
          return null
     }
     if (target === sent) return { changes: [], started: false }
     if (target > sent) {
          const open = openPart(parts, payFirst)!
          return {
               changes: [
                    { order: open.order, item: open.item, quantity: open.quantity + target - sent },
               ],
               started: false,
          }
     }
     // Not started first, newest first
     const newest = [...parts].reverse()
     const queue = [
          ...newest.filter((p) => !isStarted(p.status, payFirst)),
          ...newest.filter((p) => isStarted(p.status, payFirst)),
     ]
     let left = sent - target
     let started = false
     const changes: ItemChange[] = []
     for (const part of queue) {
          if (left === 0) break
          const off = Math.min(left, part.quantity)
          left -= off
          if (isStarted(part.status, payFirst)) started = true
          changes.push({ order: part.order, item: part.item, quantity: part.quantity - off })
     }
     return { changes, started }
}
