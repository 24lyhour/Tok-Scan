/**
 * Module 3 — Bill & payment (spec docs/modules/03-billing.md) and the Cashier POS (Module 7, guide
 * p.14). Outlet-scoped.
 *
 *   pos/      /pos: active tables · the bill (void, discount, add items) · take payment; /orders
 *             with the counter tabs on top
 *   desk/     /billing: today's paid invoices, refunds; the bill / payment pieces the POS uses
 *   drawer/   /billing/drawer: open (float), pay in / out, count and close the cash drawer
 *   guest/    /r/{org}/t/{label}/bill?k=: the guest's bill, Request bill, the receipt once paid
 *   online/   the guest's Pay with KHQR / ABA (Module 4): the QR card, settling, ABA's callback
 *   receipt/  /receipt/{INV-…}: a paid invoice's 80 mm receipt to print (`?print=1`); /receipt/test
 *             a test receipt; "Print on this device" (device-printer.ts)
 *
 * Public API — what routes in src/app import.
 */
export { PosPage, posMetadata } from './pos/page'
export { CustomerDisplayPage, customerDisplayMetadata } from './display/page'
export { CounterOrdersPage } from './pos/orders-page'
export { BillingPage, billingMetadata } from './desk/page'
export { CounterTransactionsPage, counterTransactionsMetadata } from './desk/transactions-page'
export { CashDrawerPage, cashDrawerMetadata } from './drawer/page'
/** A drawer's running totals (Sales Reports → Cash drawers shows open drawers live) */
export {
     continueDrawer,
     findCarryOver,
     loadDrawerActivity,
     openDrawer,
     openFromLastShift,
} from './server/drawer'
export { GuestBillPage, guestBillMetadata } from './guest/page'
export { ReceiptPage, receiptMetadata } from './receipt/page'
export { ReceiptTestPage, receiptTestMetadata } from './receipt/test-page'
export { OfflinePosPage, offlinePosMetadata } from './offline/page'
/** Sends what the POS did offline from another page (staff's My shift) */
export { OfflineSync } from './offline/sync'
/** POST /payway/callback — ABA PayWay confirms a guest's payment (Module 4) */
export { abaCallback, abaCallbackAlive } from './online/callback'
