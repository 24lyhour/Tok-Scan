/**
 * subscriptions — Module 15, Plan & billing (guide p.26). A restaurant chooses its tok-scan plan
 * (Starter / Growth / Premium, monthly or yearly) and pays tok-scan: online with tok-scan's OWN
 * ABA PayWay account (never a restaurant's), or by transfer that tok-scan marks paid in the console.
 *
 *   collections/plan-invoices/   tok-scan's invoices to restaurants (+ constants)
 *   logic/billing.ts             prices, upgrade / renewal / booked change, staleness (unit-tested)
 *   collections/plan-autopay/    auto-renew: the card saved at ABA (Credentials on File)
 *   server/                      invoices (create, pay, apply, void) · autopay (save card, charge
 *                                monthly) · tokscan-aba.ts · callback.ts (ABA) · cron.ts (daily)
 *   billing/                     the /settings/billing page, its actions and components
 *   receipt/                     /plan-receipt/{number}: a paid invoice's receipt (A4, print / PDF)
 *   console/                     tok-scan staff: mark paid / cancel · gateway/ (tok-scan's own ABA
 *                                account, console → Payment gateways)
 *   globals/                     tokscan-billing: that account, one record (API key encrypted)
 *   notice/                      PlanBanner (the green bar) · PlanNotice (dashboard, only when needed)
 *
 * Public API — what routes in src/app and other modules import.
 */
export * from './collections/plan-invoices/constants'
export * from './collections/plan-autopay/constants'
export type * from './types'
export { BillingPage, billingMetadata } from './billing/page'
export { PlanReceiptPage, planReceiptMetadata } from './receipt/page'
export { OrgBilling } from './console/org-billing'
export { TokscanGatewaySettings } from './console/gateway/gateway-settings'
export { PlanNotice } from './notice/plan-notice'
export { PlanBanner } from './notice/plan-banner'
export { planAbaCallback, planAbaCallbackAlive } from './server/callback'
export { linkedReturn } from './server/autopay-link'
export { subscriptionsCron } from './server/cron'
