/**
 * payment-methods module. Layout: the CRUD module standard (docs/ARCHITECTURE.md).
 *
 *   collections/   data (+ constants)                         ← payload.ts
 *   validation/    error codes + Zod schemas for the forms
 *   types/         derived types (database, values, forms, screens)
 *   payment-methods/   the /payment-methods page: list, add, delete
 *
 * Public API — what routes in src/app and other modules import.
 */
export * from './collections/payment-methods/constants'
export type * from './types'
export { PaymentMethodsPage, paymentMethodsMetadata } from './payment-methods/page'

/* Checkout payments (yarn make:submodule) */
export * from './collections/checkout-payments/constants'
export type * from './types/checkout-payment'
export { CheckoutPaymentsPage, checkoutPaymentsMetadata } from './checkout-payments/page'
