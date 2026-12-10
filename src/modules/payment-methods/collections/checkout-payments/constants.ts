/** Checkout payments (Module 4 spec §3) — values shared by the collection, the server and the texts. Plain data. */

/**
 * pending = the QR is out, waiting for the bank · paid = ABA approved it and the bill is paid ·
 * failed = ABA declined it · expired = the QR ran out unpaid · cancelled = the guest changed method ·
 * duplicate = ABA approved it but the bill was already paid another way (the owner refunds it in ABA)
 */
export const CHECKOUT_PAYMENT_STATUSES = [
     'pending',
     'paid',
     'failed',
     'expired',
     'cancelled',
     'duplicate',
] as const
export type CheckoutPaymentStatus = (typeof CHECKOUT_PAYMENT_STATUSES)[number]

export const CHECKOUT_PAYMENT_LIMITS = {
     /** ABA PayWay: tran_id is at most 20 characters */
     tranId: 20,
     message: 300,
} as const

/**
 * Who started it: the guest on their phone (their bill), or a cashier at the counter (POS — the QR
 * shows on the POS and the customer display)
 */
export const CHECKOUT_SOURCES = ['guest', 'counter'] as const
export type CheckoutSource = (typeof CHECKOUT_SOURCES)[number]

/**
 * How the payment is taken (decided 2026-12-10): `qr` — tok-scan asks ABA for the QR and shows it
 * (POS, customer display); `web` — ABA's own checkout window (its JS plugin) in the guest's
 * browser, as ABA's website guideline asks: the browser sends the signed purchase, so tok-scan
 * holds no QR, only waits for ABA's answer
 */
export const CHECKOUT_FLOWS = ['qr', 'web'] as const
export type CheckoutFlow = (typeof CHECKOUT_FLOWS)[number]
