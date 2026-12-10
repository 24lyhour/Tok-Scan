/**
 * payment-methods module (Module 4, decided 2026-12-07): a restaurant's online payment gateway —
 * ABA PayWay first (ABA Mobile deep link + KHQR).
 *
 *   collections/   payment-methods: the restaurant's gateway (key encrypted)   ← payload.ts
 *   logic/         ABA PayWay plain rules (signing text, reading answers)
 *   server/        ABA PayWay client, key encryption
 *   payments/      /settings/payments: keys, Test connection, on / off
 *   guest-payments/ /payments (sidebar): what guests can choose — KHQR, ABA Pay, card, cash (its
 *                  card grid is also in /settings/payments)
 *
 * Public API — what routes in src/app and other modules (billing) import.
 */
export * from './collections/payment-methods/constants'
export * from './collections/checkout-payments/constants'
export type * from './types'
export { ABA_CALLBACK_PATH, PaymentMethodsPage, paymentMethodsMetadata } from './payments/page'
export { GuestPaymentsPage, guestPaymentsMetadata } from './guest-payments/page'
export {
     type AbaAccount,
     abaIsOn,
     checkAbaTransaction,
     closeAbaTransaction,
     createAbaPurchase,
     loadAbaAccount,
     newAbaTranId,
     signAbaWebCheckout,
} from './server/aba-payway'
/** Local testing only (ABA_FAKE=1, never in production) */
export { abaFakeMode, fakeSettle } from './server/aba-fake'
export { type AbaCheck, type AbaStatus, type AbaWebCheckout, paidInFull } from './logic/aba'
export { guestChoices, guestPaymentsOf, posAllows, posPaymentsOf } from './logic/guest-payments'
