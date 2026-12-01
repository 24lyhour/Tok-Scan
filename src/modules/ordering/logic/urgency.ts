/**
 * Which order a table's marker shows, pure: the one that needs staff most. A new order first, then
 * food that's ready to serve, then cooking. Waiting too long makes it late (red marker).
 */
import type { OrderStatus } from '../collections/orders/constants'

/** Minutes after which an order not yet served counts as late */
export const LATE_AFTER_MINUTES = 15

const RANK: Partial<Record<OrderStatus, number>> = {
     pending: 0,
     ready: 1,
     confirmed: 2,
     preparing: 3,
}

/** Orders that put a marker on their table (served / finished ones don't) */
export const needsStaff = (status: OrderStatus) => RANK[status] !== undefined

export const isLate = (status: OrderStatus, waitMinutes: number) =>
     needsStaff(status) && status !== 'ready' && waitMinutes >= LATE_AFTER_MINUTES

/** The most urgent of a table's orders (null = nothing for staff to do) */
export function mostUrgent<T extends { status: OrderStatus; waitMinutes: number }>(
     orders: readonly T[],
): T | null {
     return (
          orders
               .filter((o) => needsStaff(o.status))
               .sort(
                    (a, b) =>
                         (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) ||
                         b.waitMinutes - a.waitMinutes,
               )[0] ?? null
     )
}
