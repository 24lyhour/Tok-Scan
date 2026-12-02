/**
 * When a table's visit is over, pure. Staff end it with "Close table" (only once nothing is still
 * waiting, cooking or ready to serve). A visit left open — nothing in progress, no bill asked for,
 * and nothing happening for SESSION_STALE_HOURS — counts as over anyway (privacy: the next guests
 * at the table start their own visit and never see the previous guests' orders).
 */
import type { OrderStatus } from '../collections/orders/constants'
import { SESSION_STALE_HOURS, type SessionStatus } from '../collections/table-sessions/constants'

/** Orders that must be served or cancelled before the table can be closed */
const IN_PROGRESS: readonly OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready']

/** Can staff close the table? (no order still waiting, cooking or ready to serve) */
export const canCloseVisit = (statuses: readonly OrderStatus[]) =>
     !statuses.some((s) => IN_PROGRESS.includes(s))

/** The visit's last sign of life: when it started, or its orders' latest change (placed, a step…) */
export function lastActivity(startedAt: string, orderTimes: readonly string[]): number {
     return Math.max(new Date(startedAt).getTime(), ...orderTimes.map((t) => new Date(t).getTime()))
}

/**
 * Is an open visit over by itself? Only when it is plainly abandoned: still `open` (not waiting
 * for its bill), nothing in progress, and nothing happened for SESSION_STALE_HOURS.
 */
export function isStaleVisit(
     visit: { status: SessionStatus; statuses: readonly OrderStatus[]; lastActivityAt: number },
     now = Date.now(),
): boolean {
     return (
          visit.status === 'open' &&
          canCloseVisit(visit.statuses) &&
          now - visit.lastActivityAt >= SESSION_STALE_HOURS * 60 * 60 * 1000
     )
}
