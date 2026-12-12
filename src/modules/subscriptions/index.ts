/**
 * subscriptions — Module 15, Plan & billing (guide p.26). A restaurant chooses its tok-scan plan
 * (Starter / Growth / Premium, monthly or yearly) and pays tok-scan: online with tok-scan's OWN
 * ABA PayWay account (never a restaurant's), or by transfer that tok-scan marks paid in the console.
 *
 *   collections/plan-invoices/   tok-scan's invoices to restaurants (+ constants)
 *   logic/billing.ts             prices, upgrade / renewal / booked change, staleness (unit-tested)
 *   server/                      invoices (create, pay, apply, void) · tokscan-aba.ts (env keys)
 *                                · callback.ts (ABA) · cron.ts (daily job)
 *   billing/                     the /settings/billing page, its actions and components
 *   console/                     tok-scan staff: mark paid / cancel (used by the super-admin console)
 *   notice/                      PlanBanner (the green bar) · PlanNotice (dashboard, only when needed)
 *
 * Public API — what routes in src/app and other modules import.
 */
export * from './collections/plan-invoices/constants'
export type * from './types'
export { BillingPage, billingMetadata } from './billing/page'
export { OrgBilling } from './console/org-billing'
export { PlanNotice } from './notice/plan-notice'
export { planAbaCallback, planAbaCallbackAlive } from './server/callback'
export { subscriptionsCron } from './server/cron'
