/** A table's visit (guide p.19): every order and payment of one sitting belongs to it. */
export const SESSION_STATUSES = ['open', 'awaiting_payment', 'closed'] as const
export type SessionStatus = (typeof SESSION_STATUSES)[number]
