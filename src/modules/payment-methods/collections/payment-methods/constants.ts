/** Payment methods (Module 4) — values and limits shared by the collection, validation and forms. */

/** Online gateways a restaurant can connect (decided 2026-12-07: ABA PayWay first) */
export const PAYMENT_PROVIDERS = ['aba_payway'] as const
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number]

export const PAYMENT_METHOD_LIMITS = {
     /** ABA PayWay: merchant_id is at most 30 characters */
     merchantId: 30,
     apiKey: 200,
} as const

/** A guest payment's QR / ABA link lives this many minutes (ABA PayWay: 3 minutes or more) */
export const ONLINE_PAYMENT_MINUTES = 5
