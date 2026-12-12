/** subscriptions data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { PlanAutopay } from './plan-autopay/collection'
import { PlanInvoices } from './plan-invoices/collection'

export const subscriptionsCollections: CollectionConfig[] = [PlanInvoices, PlanAutopay]

/** Organization-wide: the multi-tenant plugin adds `tenant` and scopes every read and write. */
export const subscriptionsTenantScoped = { 'plan-invoices': {}, 'plan-autopay': {} }

export { PlanAutopay, PlanInvoices }
