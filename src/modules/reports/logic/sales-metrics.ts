/**
 * Today's sales numbers for the dashboard (guide p.8), pure. Until Billing & Payments (Module 3)
 * exists, sales are what guests ORDERED (cancelled orders don't count), not money collected.
 *
 *   revenue · orders · avg. ticket — today, with the change vs the same time yesterday
 *   pending   — orders still waiting, cooking or ready (any day), and how many are late
 *   completed — today's orders already served, and the share of today's orders that is
 *   bestSellers — today's top dishes by quantity
 */
import { isLate, needsStaff, type OrderStatus } from '@/modules/ordering/rules'

/** One dish line: `key` groups the same dish (its product id, or its name if the dish is gone) */
export type SaleLine = { key: string; name: string; quantity: number }
export type SaleOrder = { status: OrderStatus; total: number; items: readonly SaleLine[] }
/** An order not yet served, and how long it has been waiting */
export type OpenOrder = { status: OrderStatus; waitMinutes: number }

export type BestSeller = { key: string; name: string; quantity: number }

export type SalesMetrics = {
     revenue: { value: number; change: number | null }
     orders: { value: number; change: number | null }
     /** null value: no orders today (an average of nothing isn't $0) */
     avgTicket: { value: number | null; change: number | null }
     pending: { value: number; late: number }
     completed: { value: number; rate: number | null }
     bestSellers: BestSeller[]
     /** Orders placed today, cancelled ones included (has anything happened yet?) */
     placedToday: number
}

const cents = (amount: number) => Math.round(amount * 100) / 100

/** Served to the table, or the visit is already closed */
const DONE: readonly OrderStatus[] = ['served', 'completed']

const counted = (orders: readonly SaleOrder[]) => orders.filter((o) => o.status !== 'cancelled')

/** Total sales, order count and average ticket of a set of orders (cancelled ones left out) */
export function summarize(orders: readonly SaleOrder[]) {
     const sold = counted(orders)
     const revenue = cents(sold.reduce((sum, o) => sum + o.total, 0))
     return {
          revenue,
          orders: sold.length,
          avgTicket: sold.length ? cents(revenue / sold.length) : 0,
          done: sold.filter((o) => DONE.includes(o.status)).length,
     }
}

/** % change, one decimal (12.4); null when there's nothing to compare with */
export function percentChange(current: number, previous: number): number | null {
     if (previous <= 0) return null
     return Math.round(((current - previous) / previous) * 1000) / 10
}

/** The top dishes by quantity (ties: by name), cancelled orders left out */
export function bestSellers(orders: readonly SaleOrder[], limit = 5): BestSeller[] {
     const byDish = new Map<string, BestSeller>()
     for (const line of counted(orders).flatMap((o) => o.items)) {
          const dish = byDish.get(line.key)
          if (dish) dish.quantity += line.quantity
          else byDish.set(line.key, { ...line })
     }
     return [...byDish.values()]
          .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
          .slice(0, limit)
}

/**
 * The dashboard's numbers. `today`: orders placed since midnight (Phnom Penh);
 * `yesterday`: orders placed yesterday up to this time of day (a fair comparison all day long);
 * `open`: orders not yet served, whatever day they were placed.
 */
export function salesMetrics({
     today,
     yesterday,
     open,
}: {
     today: readonly SaleOrder[]
     yesterday: readonly SaleOrder[]
     open: readonly OpenOrder[]
}): SalesMetrics {
     const now = summarize(today)
     const before = summarize(yesterday)
     const waiting = open.filter((o) => needsStaff(o.status))
     return {
          revenue: { value: now.revenue, change: percentChange(now.revenue, before.revenue) },
          orders: { value: now.orders, change: percentChange(now.orders, before.orders) },
          avgTicket: now.orders
               ? { value: now.avgTicket, change: percentChange(now.avgTicket, before.avgTicket) }
               : { value: null, change: null },
          pending: {
               value: waiting.length,
               late: waiting.filter((o) => isLate(o.status, o.waitMinutes)).length,
          },
          completed: {
               value: now.done,
               rate: now.orders ? Math.round((now.done / now.orders) * 100) : null,
          },
          bestSellers: bestSellers(today),
          placedToday: today.length,
     }
}
