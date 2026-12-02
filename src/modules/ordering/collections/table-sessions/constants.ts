/** A table's visit (guide p.19): every order and payment of one sitting belongs to it. */
export const SESSION_STATUSES = ['open', 'awaiting_payment', 'closed'] as const
export type SessionStatus = (typeof SESSION_STATUSES)[number]

/**
 * A visit with no new order for this long is over, even if staff forgot "Close table": the next
 * guest at the table starts a new visit and never sees the previous guests' orders.
 */
export const SESSION_STALE_HOURS = 4
