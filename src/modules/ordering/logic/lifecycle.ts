/**
 * Order lifecycle (guide p.19), pure. The restaurant moves an order one step forward; cancelling is
 * allowed only before cooking starts ("Cancelled is allowed from Pending or Confirmed only").
 */
import type { OrderStatus } from '../collections/orders/constants'

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
     pending: 'confirmed',
     confirmed: 'preparing',
     preparing: 'ready',
     ready: 'served',
     served: 'completed',
}

/** The one step forward from here (null = the end) */
export const nextStatus = (from: OrderStatus): OrderStatus | null => NEXT[from] ?? null

/**
 * What one staff tap goes to from here. **Accept = start cooking** (decided 2026-11-30, design-guide
 * §7 #18): a new order goes straight to Preparing, with Confirmed recorded on the way.
 */
export const nextTap = (from: OrderStatus): OrderStatus | null =>
     from === 'pending' ? 'preparing' : nextStatus(from)

/**
 * The statuses one staff tap goes through to reach `to` (each written with its time and in the
 * activity log), or null when not allowed now (e.g. another device moved the order first).
 */
export function tapSteps(from: OrderStatus, to: OrderStatus): OrderStatus[] | null {
     if (to === 'cancelled') return canMove(from, 'cancelled') ? ['cancelled'] : null
     if (from === 'pending' && to === 'preparing') return ['confirmed', 'preparing']
     return canMove(from, to) ? [to] : null
}

/** May an order go from `from` to `to`? */
export function canMove(from: OrderStatus, to: OrderStatus): boolean {
     if (to === 'cancelled') return from === 'pending' || from === 'confirmed'
     return NEXT[from] === to
}

/** Still being handled (not finished, not cancelled) */
export const isActive = (status: OrderStatus) => status !== 'completed' && status !== 'cancelled'

/** The time field written when an order reaches a status */
export const STATUS_TIME_FIELD = {
     pending: 'placedAt',
     confirmed: 'confirmedAt',
     preparing: 'preparingAt',
     ready: 'readyAt',
     served: 'servedAt',
     completed: 'completedAt',
     cancelled: 'cancelledAt',
} as const satisfies Record<OrderStatus, string>
