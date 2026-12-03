/**
 * A table's bill, pure (Module 3 spec §2). The bill is the sum of the served orders' own totals —
 * each order was priced with service charge and VAT when it was placed, the same numbers as Sales
 * Reports. USD exact to the cent; only Riel is rounded (decision #26).
 */
import type { OrderStatus } from '@/modules/ordering/rules'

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

export type BillLine = {
     name: string
     options: string[]
     /** Which orders it came from, by their last 4 digits ("0147", "0152") — guide p.14 ORDER */
     orders: string[]
     quantity: number
     unitPrice: number
     amount: number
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
          for (const item of order.items) {
               const unitPrice = cents(item.lineTotal / item.quantity)
               const key = JSON.stringify([item.name, item.options, unitPrice])
               const line = lines.get(key)
               if (line) {
                    line.quantity += item.quantity
                    line.amount = cents(line.amount + item.lineTotal)
                    if (!line.orders.includes(short)) line.orders.push(short)
               } else {
                    lines.set(key, {
                         name: item.name,
                         options: item.options,
                         orders: [short],
                         quantity: item.quantity,
                         unitPrice,
                         amount: item.lineTotal,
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

/** Cash: the change to give back (USD), or null when not enough was received */
export function cashChange(total: number, received: number): number | null {
     const change = cents(received - total)
     return change < 0 ? null : change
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
