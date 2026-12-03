/**
 * Cash drawer arithmetic (Module 3 spec §4), pure. Everything in USD, exact to the cent; Riel
 * counted at closing is turned into USD at the branch's rate.
 */
import type { MovementKind } from '../collections/cash-movements/constants'

const cents = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

export type DrawerTotals = {
     float: number
     /** Cash payments taken into this drawer (what the bills cost, not what was handed over) */
     cashSales: number
     payIns: number
     payOuts: number
     /** Cash given back to guests (refunds) */
     refunds: number
     /** What should be in the drawer now */
     expected: number
}

/** float + cash sales + pay ins − pay outs − cash refunds */
export function drawerTotals(
     float: number,
     sales: readonly number[],
     movements: readonly { kind: MovementKind; amount: number }[],
     refunded: readonly number[] = [],
): DrawerTotals {
     const sum = (values: readonly number[]) => cents(values.reduce((t, v) => t + v, 0))
     const cashSales = sum(sales)
     const payIns = sum(movements.filter((m) => m.kind === 'in').map((m) => m.amount))
     const payOuts = sum(movements.filter((m) => m.kind === 'out').map((m) => m.amount))
     const refunds = sum(refunded)
     return {
          float: cents(float),
          cashSales,
          payIns,
          payOuts,
          refunds,
          expected: cents(float + cashSales + payIns - payOuts - refunds),
     }
}

/** The counted cash in USD: dollars + Riel at the rate (no rate → Riel can't be counted) */
export function countedTotal(usd: number, khr: number, rate: number): number {
     return cents(usd + (rate > 0 ? khr / rate : 0))
}

/** counted − expected: over (+), short (−) */
export const cashDifference = (counted: number, expected: number) => cents(counted - expected)

export type DifferenceKind = 'even' | 'over' | 'short'

export const differenceKind = (difference: number): DifferenceKind =>
     difference > 0 ? 'over' : difference < 0 ? 'short' : 'even'

/** Can this much be paid out? Never more than the cash that should be in the drawer */
export const canPayOut = (amount: number, expected: number) => cents(amount) <= cents(expected)
