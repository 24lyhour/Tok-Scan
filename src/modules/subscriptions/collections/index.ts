/** subscriptions data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { PlanInvoices } from './plan-invoices/collection'

export const subscriptionsCollections: CollectionConfig[] = [PlanInvoices]

/** Organization-wide: the multi-tenant plugin adds `tenant` and scopes every read and write. */
export const subscriptionsTenantScoped = { 'plan-invoices': {} }

export { PlanInvoices }
