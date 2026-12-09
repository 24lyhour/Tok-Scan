/**
 * A table's bill, pure (Module 3 spec §2). The bill is the sum of the served orders' own totals —
 * each order was priced with service charge and VAT when it was placed, the same numbers as Sales
 * Reports. USD exact to the cent; only Riel is rounded (decision #26).
 */
import type { OrderStatus } from '@/modules/ordering/rules'
import { usdToKhr } from '@/shared/i18n/format'

/** What the bill needs of an order */
export type BillOrder = {
     id: number
     /** ORD-YYMMDD-NNNN */
     number: string
     status: OrderStatus
     items: { name: string; options: string[]; quantity: number; lineTotal: number }[]
     subtotal: number
     serviceCharge: number
     vat: number
     total: number
}

/** Where a bill line's dishes are: one item of one order (oldest order first) */
export type BillPart = {
     order: number
     /** The item's place in the order's items */
     item: number
     quantity: number
     status: OrderStatus
}

export type BillLine = {
     name: string
     options: string[]
     /** Which orders it came from, by their last 4 digits ("0147", "0152") — guide p.14 ORDER */
     orders: string[]
     quantity: number
     unitPrice: number
     amount: number
     /** The order items behind it — what Edit changes on the POS */
     parts: BillPart[]
}
export type BillTotals = {
     subtotal: number
     /** Off the subtotal (a % discount), before service charge and VAT */
     discount: number
     serviceCharge: number
     vat: number
     total: number
}

const cents = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

/** Orders still waiting, cooking or ready: the bill can't be paid while one is left */
const IN_PROGRESS: readonly OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready']

/**
 * Can the bill be paid now? 'inProgress' = an order is still waiting, cooking or ready to serve;
 * 'empty' = nothing to bill (no order left to pay). `payFirst` (an order with no table, at the
 * counter): its orders are paid as soon as they are sent — in progress or not.
 */
export function payState(
     statuses: readonly OrderStatus[],
     billable: number,
     payFirst = false,
): 'ok' | 'inProgress' | 'empty' {
     if (payFirst && billable > 0) return 'ok'
     if (statuses.some((s) => IN_PROGRESS.includes(s))) return 'inProgress'
     return billable > 0 ? 'ok' : 'empty'
}

/**
 * Does the visit pay first? With no table (the counter) always. At a table only while an order still
 * to pay is a pay-first one (a guest's QR order at a pay-first branch): once the guest paid it, a
 * dish staff add later is billed the usual way, once served. Nothing left to pay: the paid orders
 * still cooking say it (so the ticket reads "Paid · in the kitchen").
 */
export function visitPaysFirst(
     noTable: boolean,
     orders: readonly { id: number; status: OrderStatus; payFirst?: boolean | null }[],
     paid: ReadonlySet<unknown>,
): boolean {
     if (noTable) return true
     const open = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'completed')
     const toPay = open.filter((o) => !paid.has(o.id))
     return (toPay.length ? toPay : open).some((o) => o.payFirst === true)
}

/** Orders a bill charges: served ones — or, paying first (no table), every one not cancelled */
export const isBillable = (status: OrderStatus, payFirst: boolean) =>
     payFirst ? status !== 'cancelled' && status !== 'completed' : status === 'served'

/**
 * The dishes of the bill: the same dish with the same choices and price is one line (2× + 1× = 3×),
 * with the orders it came from
 */
export function billLines(orders: readonly BillOrder[]): BillLine[] {
     const lines = new Map<string, BillLine>()
     for (const order of orders) {
          const short = order.number.slice(-4)
          for (const [index, item] of order.items.entries()) {
               const unitPrice = cents(item.lineTotal / item.quantity)
               const key = JSON.stringify([item.name, item.options, unitPrice])
               const line = lines.get(key)
               const part = {
                    order: order.id,
                    item: index,
                    quantity: item.quantity,
                    status: order.status,
               }
               if (line) {
                    line.quantity += item.quantity
                    line.amount = cents(line.amount + item.lineTotal)
                    if (!line.orders.includes(short)) line.orders.push(short)
                    line.parts.push(part)
               } else {
                    lines.set(key, {
                         name: item.name,
                         options: item.options,
                         orders: [short],
                         quantity: item.quantity,
                         unitPrice,
                         amount: item.lineTotal,
                         parts: [part],
                    })
               }
          }
     }
     return [...lines.values()]
}

/** The bill's totals: the sum of its orders' own totals */
export function billTotals(orders: readonly BillOrder[]): BillTotals {
     const sum = (pick: (o: BillOrder) => number) => cents(orders.reduce((t, o) => t + pick(o), 0))
     return {
          subtotal: sum((o) => o.subtotal),
          discount: 0,
          serviceCharge: sum((o) => o.serviceCharge),
          vat: sum((o) => o.vat),
          total: sum((o) => o.total),
     }
}

/**
 * The bill with a % discount (guide p.18 order: Subtotal → Discount → Service → VAT): the discount
 * comes off the subtotal, and service charge and VAT — each a % of what is before it — shrink by
 * the same share. USD to the cent.
 */
export function withDiscount(totals: BillTotals, percent: number): BillTotals {
     if (percent <= 0) return { ...totals, discount: 0 }
     const keep = 1 - Math.min(percent, 100) / 100
     const discount = cents((totals.subtotal * Math.min(percent, 100)) / 100)
     const serviceCharge = cents(totals.serviceCharge * keep)
     const vat = cents(totals.vat * keep)
     return {
          subtotal: totals.subtotal,
          discount,
          serviceCharge,
          vat,
          total: cents(totals.subtotal - discount + serviceCharge + vat),
     }
}

/** Cash handed over: dollar notes and Riel notes (decision 2026-12-03: the drawer keeps both) */
export type CashReceived = { usd: number; khr: number }

/** How the change is given back: dollars, Riel, or whole dollars + the cents in Riel */
export const CHANGE_MODES = ['mixed', 'usd', 'khr'] as const
export type ChangeMode = (typeof CHANGE_MODES)[number]

/** Riel moves in 100s: a guest paying the bill's Riel total, rounded, is up to ៛50 off */
const RIEL_SLACK = 50

/**
 * Cash: the change owed (its value in USD), or null when not enough was received. Riel counts at
 * the branch's rate (none set: Riel can't be taken).
 */
export function cashChange(total: number, received: CashReceived, rate: number): number | null {
     const khr = rate > 0 ? received.khr : 0
     // Paid partly in Riel, off by less than its rounding (either way): even
     if (khr > 0 && Math.abs((received.usd - total) * rate + khr) <= RIEL_SLACK) return 0
     const change = cents(received.usd + (khr > 0 ? khr / rate : 0) - total)
     return change < 0 ? null : change
}

/**
 * The change in notes: all dollars, all Riel (to ៛100), or whole dollars + the rest in Riel
 * ($4.56 → $4 + ៛2,300 at 4,100). No rate: dollars.
 */
export function splitChange(change: number, rate: number, mode: ChangeMode): CashReceived {
     if (rate <= 0 || mode === 'usd' || change <= 0)
          return { usd: cents(Math.max(change, 0)), khr: 0 }
     if (mode === 'khr') return { usd: 0, khr: usdToKhr(change, rate) }
     const dollars = Math.floor(change + 1e-9)
     return { usd: dollars, khr: usdToKhr(change - dollars, rate) }
}

/**
 * The change mode a cashier starts with: dollars + Riel when the drawer has the Riel for it (the
 * usual way in Cambodia), else dollars.
 */
export function defaultChangeMode(change: number, rate: number, rielAvailable: number): ChangeMode {
     if (rate <= 0) return 'usd'
     return splitChange(change, rate, 'mixed').khr <= rielAvailable ? 'mixed' : 'usd'
}

/** Riel the cashier taps: the bill in Riel, then the next round amounts above it — at most five */
export function quickRiel(total: number, rate: number): number[] {
     if (rate <= 0) return []
     const exact = usdToKhr(total, rate)
     const amounts = new Set<number>([exact])
     for (const step of [5_000, 10_000, 50_000, 100_000, 200_000]) {
          amounts.add((Math.floor(exact / step) + 1) * step)
     }
     return [...amounts].sort((a, b) => a - b).slice(0, 5)
}

/**
 * Amounts a cashier taps instead of typing (guide p.14 "Exact, $25, $30, $50"): the exact total,
 * then the next round amounts above it — at most five, smallest first.
 */
export function quickAmounts(total: number): number[] {
     const amounts = new Set<number>([cents(total)])
     for (const step of [5, 10, 20, 50, 100]) {
          // Strictly above: a guest paying $20 for a $20 bill is "Exact"
          amounts.add((Math.floor(total / step) + 1) * step)
     }
     return [...amounts].sort((a, b) => a - b).slice(0, 5)
}

/** The billed orders as one key: the same orders can't be billed twice (rule #6) */
export const billKeyOf = (orderIds: readonly number[]) =>
     [...orderIds].sort((a, b) => a - b).join(',')

/**
 * Split payment (decided 2026-12-04): what is left to pay after the parts already added (KHQR /
 * card / other, each with its amount) — the last payment covers it (cash pays the rest, with
 * change). Null when the parts are not valid: an amount of 0 or less, or the parts paying the whole
 * bill or more (then the last part is the payment itself, not a part).
 */
export function splitRemaining(total: number, parts: readonly { amount: number }[]): number | null {
     if (parts.some((p) => !(p.amount > 0))) return null
     const left = cents(total - parts.reduce((sum, p) => sum + p.amount, 0))
     return left > 0 ? left : null
}

/**
 * Split evenly between `ways` guests: each one's share, rounded down to the cent — the cents left
 * over go on the last payment (e.g. $10.00 ÷ 3 → $3.33, $3.33, then $3.34). 0 when it can't be split.
 */
export function equalShare(total: number, ways: number): number {
     if (!(total > 0) || !Number.isInteger(ways) || ways < 2) return 0
     return Math.floor(cents(total * 100) / ways) / 100
}
