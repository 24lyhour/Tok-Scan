/**
 * Cash drawer arithmetic (Module 3 spec §4), pure. Dollars and Riel are kept apart (decision
 * 2026-12-03): each has its float, cash sales (what was handed over less the change given back in
 * it), pay ins / outs and expected amount — dollars exact to the cent, Riel whole. Cash refunds
 * are given back in dollars.
 */
import type { CashCurrency, MovementKind } from '../collections/cash-movements/constants'

const cents = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

/** One currency of the drawer */
export type CurrencyTotals = {
     float: number
     /** Cash taken in this currency for bills, less the change given back in it */
     cashSales: number
     /** The change handed back in this currency (already taken off cash sales; shown only) */
     changeGiven: number
     payIns: number
     payOuts: number
     /** Cash given back to guests (refunds — dollars only) */
     refunds: number
     /** What should be in the drawer now */
     expected: number
}

/** The dollars (top level, as before) and the Riel of a drawer */
export type DrawerTotals = CurrencyTotals & { khr: CurrencyTotals }

/** A cash payment's effect on the drawer: dollars and Riel in, less the change in each */
export type CashFlow = { usd: number; khr: number }

/** A pay in / out (no currency: dollars, rows from before Riel) */
export type Movement = { kind: MovementKind; amount: number; currency?: CashCurrency | null }

/** What a cash payment leaves in the drawer, per currency (old rows: no Riel, change in dollars) */
export function cashFlowOf(payment: {
     amount: number
     received?: number | null
     change?: number | null
     receivedKhr?: number | null
     changeKhr?: number | null
}): CashFlow {
     return {
          usd: cents((payment.received ?? payment.amount) - (payment.change ?? 0)),
          khr: Math.round((payment.receivedKhr ?? 0) - (payment.changeKhr ?? 0)),
     }
}

/** The change a cash payment gave back, per currency (old rows: change in dollars) */
export function changeOf(payment: { change?: number | null; changeKhr?: number | null }): CashFlow {
     return { usd: cents(payment.change ?? 0), khr: Math.round(payment.changeKhr ?? 0) }
}

/** float + cash sales + pay ins − pay outs − cash refunds, for dollars and for Riel */
export function drawerTotals(drawer: {
     float: number
     floatKhr?: number | null
     sales: readonly CashFlow[]
     movements: readonly Movement[]
     /** Cash refunds (dollars) */
     refunds?: readonly number[]
     /** The change each cash payment gave back (for the Change given card) */
     change?: readonly CashFlow[]
}): DrawerTotals {
     const ledger = (
          currency: CashCurrency,
          float: number,
          sales: readonly number[],
          refunded: readonly number[],
          given: readonly number[],
     ): CurrencyTotals => {
          const round = currency === 'USD' ? cents : Math.round
          const sum = (values: readonly number[]) => round(values.reduce((t, v) => t + v, 0))
          const mine = drawer.movements.filter((m) => (m.currency ?? 'USD') === currency)
          const cashSales = sum(sales)
          const payIns = sum(mine.filter((m) => m.kind === 'in').map((m) => m.amount))
          const payOuts = sum(mine.filter((m) => m.kind === 'out').map((m) => m.amount))
          const refunds = sum(refunded)
          return {
               float: round(float),
               cashSales,
               changeGiven: sum(given),
               payIns,
               payOuts,
               refunds,
               expected: round(float + cashSales + payIns - payOuts - refunds),
          }
     }
     return {
          ...ledger(
               'USD',
               drawer.float,
               drawer.sales.map((s) => s.usd),
               drawer.refunds ?? [],
               (drawer.change ?? []).map((c) => c.usd),
          ),
          khr: ledger(
               'KHR',
               drawer.floatKhr ?? 0,
               drawer.sales.map((s) => s.khr),
               [],
               (drawer.change ?? []).map((c) => c.khr),
          ),
     }
}

/** counted − expected: over (+), short (−) — dollars to the cent, Riel whole */
export const cashDifference = (
     counted: number,
     expected: number,
     currency: CashCurrency = 'USD',
) => (currency === 'USD' ? cents(counted - expected) : Math.round(counted - expected))

export type DifferenceKind = 'even' | 'over' | 'short'

export const differenceKind = (difference: number): DifferenceKind =>
     difference > 0 ? 'over' : difference < 0 ? 'short' : 'even'

/** Can this much be paid out? Never more than the cash (of that currency) that should be in it */
export const canPayOut = (amount: number, expected: number) => cents(amount) <= cents(expected)
