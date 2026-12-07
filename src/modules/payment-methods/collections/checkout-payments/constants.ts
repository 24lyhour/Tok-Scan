/** Checkout payment limits and values — used by the collection, validation and forms. Plain data. */
export const CHECKOUT_PAYMENT_LIMITS = { name: 80 } as const

/** active = in use · archived = kept for history, hidden from lists */
export const CHECKOUT_PAYMENT_STATUSES = ['active', 'archived'] as const
export type CheckoutPaymentStatus = (typeof CHECKOUT_PAYMENT_STATUSES)[number]
