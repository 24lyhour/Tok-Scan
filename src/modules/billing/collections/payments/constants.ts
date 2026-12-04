/**
 * Payments (Module 3 + 4): the ledger of every attempt (guide p.12) — never edited or deleted;
 * corrections and refunds are new entries. The first version takes cash; KHQR / ABA / card come
 * with Module 4.
 */
export const PAYMENT_METHODS = ['cash', 'khqr', 'aba', 'card', 'other'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

/** The methods staff choose at the counter (guide p.14 tiles); ABA PayWay comes with Module 4 */
export const COUNTER_METHODS = ['cash', 'khqr', 'card', 'other'] as const
export type CounterMethod = (typeof COUNTER_METHODS)[number]

export const PAYMENT_LIMITS = {
     /** The most cash (USD) a cashier can type as received */
     received: 100_000,
     reference: 60,
     /** Split payment: KHQR / card / other parts before the last one (decided 2026-12-04) */
     parts: 5,
} as const
