/**
 * When a table's visit is over, pure. Paying the bill ends it (Module 3); staff end it by hand with
 * "Close table" only at $0 (nothing in progress, nothing served left to pay). A visit left open — nothing in progress, no bill asked for,
 * and nothing happening for SESSION_STALE_HOURS — counts as over anyway (privacy: the next guests
 * at the table start their own visit and never see the previous guests' orders).
 */
import type { OrderStatus } from '../collections/orders/constants'
import { SESSION_STALE_HOURS, type SessionStatus } from '../collections/table-sessions/constants'

/** Orders that must be served or cancelled before the table can be closed */
const IN_PROGRESS: readonly OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready']

/** Is the visit's cooking over? (no order still waiting, cooking or ready to serve) */
export const canCloseVisit = (statuses: readonly OrderStatus[]) =>
     !statuses.some((s) => IN_PROGRESS.includes(s))

/**
 * Can staff end the visit by hand ("Close table")? Only at $0 (guide p.14 "Close unlocks when
 * balance = $0.00", p.15 "Sessions cannot end with an unpaid balance"): nothing in progress and no
 * served order left to pay — paying the bill completes its orders and closes the table by itself
 * (Module 3), so a served order in an open visit is one not paid yet.
 */
export const isSettled = (statuses: readonly OrderStatus[]) =>
     canCloseVisit(statuses) && !statuses.includes('served')

/** The visit's last sign of life: when it started, or its orders' latest change (placed, a step…) */
export function lastActivity(startedAt: string, orderTimes: readonly string[]): number {
     return Math.max(new Date(startedAt).getTime(), ...orderTimes.map((t) => new Date(t).getTime()))
}

/**
 * Left open from an earlier business day (decided 2026-12-04): it started before today's business
 * day and no order was placed since. Never the table's current visit — new guests start their own
 * — and it stays open on the POS under "Earlier days" until its bill is charged or cancelled.
 */
export function isEarlierVisit(
     startedAt: string,
     placedAts: readonly string[],
     dayStart: number,
): boolean {
     const before = (iso: string) => new Date(iso).getTime() < dayStart
     return before(startedAt) && placedAts.every(before)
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
