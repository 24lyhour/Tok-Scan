/**
 * Module 3 — Bill & cash payment (spec docs/modules/03-billing.md). Outlet-scoped.
 *
 *   desk/     /billing: tables to pay, the bill, cash with change (owner, Manager, Cashier)
 *   guest/    /r/{org}/t/{label}/bill?k=: the guest's bill, Request bill, the receipt once paid
 *
 * Public API — what routes in src/app import.
 */
export { BillingPage, billingMetadata } from './desk/page'
export { GuestBillPage, guestBillMetadata } from './guest/page'
