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
