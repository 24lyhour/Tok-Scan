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

/**
 * What a guest can choose on their bill (guide S08, decided 2026-12-08), in the guide's order. The
 * owner switches each on / off in Payments (sidebar). ABA KHQR is ABA's one combined flow
 * (`abapay_khqr_deeplink`): on a phone it opens ABA Mobile, and its QR is the fallback for any bank
 * app — so there is no separate "ABA Pay" choice (dropped 2026-12-08).
 */
export const GUEST_PAY_METHODS = ['khqr', 'card', 'cash'] as const
export type GuestPayMethod = (typeof GUEST_PAY_METHODS)[number]

/** Paid in the guest's own banking app, through the restaurant's ABA PayWay */
export const ONLINE_PAY_METHODS = ['khqr'] as const satisfies readonly GuestPayMethod[]
/** Paid to a staff member, who comes to the table (the guest's bill request says which) */
export const STAFF_PAY_METHODS = ['card', 'cash'] as const satisfies readonly GuestPayMethod[]
export type StaffPayMethod = (typeof STAFF_PAY_METHODS)[number]

export const isOnlinePayMethod = (m: GuestPayMethod): m is (typeof ONLINE_PAY_METHODS)[number] =>
     (ONLINE_PAY_METHODS as readonly string[]).includes(m)
