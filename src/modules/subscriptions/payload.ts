/** Backend entry of the subscriptions module — imported only by src/modules/index.ts. */
export { subscriptionsCollections, subscriptionsTenantScoped } from './collections'
/** tok-scan's own payment account (one record, console → Payment gateways) */
export { TokscanBilling } from './globals/tokscan-billing'
