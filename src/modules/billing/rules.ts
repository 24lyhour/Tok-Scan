/**
 * Browser-safe entry of the billing module: error codes, payment methods and the pure bill rules —
 * for client forms and the texts. No server code.
 */
export type { BillingErrorCode } from './validation/errors'
export { PAYMENT_METHODS, type PaymentMethod } from './collections/payments/constants'
export { cashChange, quickAmounts } from './logic/bill'
export type { DrawerTotals } from './logic/drawer'
export { autoPrintsReceipt, autoSendsOffline } from './logic/pos-settings'
