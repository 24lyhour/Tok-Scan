/**
 * Inventory's plain rules (Module 17) — no database, unit-tested: quantities, a dish's cost from its
 * recipe, and how a stock adjustment changes what is on hand.
 */
import type { StockMovementKind } from '../collections/stock-movements/constants'

/** Quantities keep 3 decimals (base units: g, ml, piece) */
export const roundQty = (v: number) => Math.round(v * 1000) / 1000

/** Money in USD, to the cent */
export const roundUsd = (v: number) => Math.round(v * 100) / 100

/** A dish's cost: each recipe line × its stock item's average cost (USD per base unit) */
export function recipeCost(lines: readonly { quantity: number; averageCost: number }[]): number {
     return roundUsd(lines.reduce((sum, l) => sum + l.quantity * l.averageCost, 0))
}

/** What a dish earns over its recipe: amount and share of the price (null without a price) */
export function recipeMargin(
     price: number,
     cost: number,
): { amount: number; percent: number | null } {
     const amount = roundUsd(price - cost)
     return { amount, percent: price > 0 ? Math.round((amount / price) * 1000) / 10 : null }
}

/**
 * The cashier / manager's adjustment (spec §1.6, §3.3): add (found, opening stock), remove (a
 * correction), waste (thrown away) or count (set to what is really there). Gives the ledger line —
 * kind and signed quantity — or null when nothing changes. `first`: no stock was ever recorded for
 * this item here (an "add" is then its opening stock).
 */
export type AdjustMode = 'add' | 'remove' | 'waste' | 'count'
export const ADJUST_MODES: readonly AdjustMode[] = ['add', 'remove', 'waste', 'count']

export function adjustmentLine(
     mode: AdjustMode,
     quantity: number,
     onHand: number,
     first: boolean,
): { kind: StockMovementKind; quantity: number } | null {
     const q = roundQty(quantity)
     switch (mode) {
          case 'add':
               return q > 0 ? { kind: first ? 'opening' : 'adjust', quantity: q } : null
          case 'remove':
               return q > 0 ? { kind: 'adjust', quantity: -q } : null
          case 'waste':
               return q > 0 ? { kind: 'waste', quantity: -q } : null
          case 'count': {
               const difference = roundQty(q - onHand)
               if (difference === 0) return null
               return { kind: first ? 'opening' : 'adjust', quantity: difference }
          }
     }
}

/**
 * The item's new average cost after goods are received (spec §4.1), per organization:
 * (on hand × old cost + received × its cost) ÷ (on hand + received), in USD per base unit. Stock
 * below zero counts as none (it was sold before it was recorded).
 */
export function averageCostAfter(
     onHand: number,
     oldCost: number,
     received: number,
     receivedCost: number,
): number {
     const before = Math.max(0, onHand)
     const total = before + received
     if (received <= 0 || total <= 0) return oldCost
     return Math.round(((before * oldCost + received * receivedCost) / total) * 1e6) / 1e6
}

/** TRF-MHB-2612- : every transfer number of that restaurant and month starts with this */
export const transferPrefix = (code: string, month: string) => `TRF-${code.toUpperCase()}-${month}-`

/** STK-MHB-2612- : every stocktake number of that restaurant and month starts with this */
export const stocktakePrefix = (code: string, month: string) =>
     `STK-${code.toUpperCase()}-${month}-`

/** GRN-MHB-2612- : every receipt number of that restaurant and month starts with this */
export const receiptPrefix = (code: string, month: string) => `GRN-${code.toUpperCase()}-${month}-`

/** The next number after the month's numbers so far: GRN-MHB-2612-00001, TRF-MHB-2612-00001 */
export function nextReceiptNumber(last: string | undefined, prefix: string): string {
     const used = last?.startsWith(prefix) ? Number(last.slice(prefix.length)) : 0
     return `${prefix}${String((Number.isInteger(used) ? used : 0) + 1).padStart(5, '0')}`
}

/**
 * What an order uses from stock (spec §4.4): each line's dish × its recipe, added up per stock
 * item — 2 Fish Amok with 180 g fish each = 360 g fish. Lines without a product or recipe use nothing.
 */
export function stockUsed(
     lines: readonly { product: number | null; quantity: number }[],
     recipes: ReadonlyMap<number, readonly { item: number; quantity: number }[]>,
): Map<number, number> {
     const used = new Map<number, number>()
     for (const line of lines) {
          const recipe = line.product == null ? undefined : recipes.get(line.product)
          if (!recipe || line.quantity <= 0) continue
          for (const r of recipe)
               used.set(r.item, roundQty((used.get(r.item) ?? 0) + r.quantity * line.quantity))
     }
     return used
}

/** An order's status counts as sold (stock out) once it reached the guest */
export const isSoldStatus = (status: string | null | undefined) =>
     status === 'served' || status === 'completed'

/**
 * How many portions of a dish the stock can still make (Inventory → Products): what is on hand of
 * each recipe item ÷ what one portion uses, the smallest of them, in whole portions — and the item
 * that limits it (it runs out first). An item listed twice counts once with both amounts; nothing
 * on hand or below zero = 0. `null` for a dish without a recipe.
 */
export function portionsLeft(
     lines: readonly { item: number; quantity: number }[],
     onHand: ReadonlyMap<number, number>,
): { portions: number; limit: number } | null {
     const perPortion = new Map<number, number>()
     for (const l of lines)
          if (l.quantity > 0)
               perPortion.set(l.item, roundQty((perPortion.get(l.item) ?? 0) + l.quantity))
     let best: { portions: number; limit: number } | null = null
     for (const [item, quantity] of perPortion) {
          // roundQty first: 0.3 / 0.1 is 2.9999… in floating point
          const portions = Math.max(0, Math.floor(roundQty((onHand.get(item) ?? 0) / quantity)))
          if (!best || portions < best.portions) best = { portions, limit: item }
     }
     return best
}

/** One counted line of a stocktake, compared with what is on hand */
export type CountDifference = {
     item: number
     /** On hand now (what tok-scan expects) */
     expected: number
     counted: number
     /** counted − expected: + found more, − missing */
     difference: number
     /** difference × the item's average cost, USD */
     value: number
}

/**
 * A stocktake's differences (spec §3.7, §4.3): every COUNTED line against what is on hand now —
 * Complete sets the stock to what was counted, like Adjust stock → Count. Lines not counted (null)
 * change nothing and are left out. `value`: Σ difference × average cost (− = stock missing).
 */
export function countDifferences(
     lines: readonly { item: number; counted: number | null }[],
     onHand: ReadonlyMap<number, number>,
     averageCost: ReadonlyMap<number, number>,
): { lines: CountDifference[]; changed: number; value: number } {
     const out: CountDifference[] = []
     for (const l of lines) {
          if (l.counted === null) continue
          const expected = roundQty(onHand.get(l.item) ?? 0)
          const counted = roundQty(l.counted)
          const difference = roundQty(counted - expected)
          const value = roundUsd(difference * (averageCost.get(l.item) ?? 0))
          out.push({ item: l.item, expected, counted, difference, value })
     }
     return {
          lines: out,
          changed: out.filter((l) => l.difference !== 0).length,
          value: roundUsd(
               out.reduce((sum, l) => sum + l.difference * (averageCost.get(l.item) ?? 0), 0),
          ),
     }
}
