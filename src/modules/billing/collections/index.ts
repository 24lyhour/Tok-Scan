/** Billing data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { Invoices } from './invoices/collection'
import { Payments } from './payments/collection'

export const billingCollections: CollectionConfig[] = [Invoices, Payments]

/** Outlet-level: the multi-tenant plugin adds `tenant` and scopes every read and write. */
export const billingTenantScoped = { invoices: {}, payments: {} }

export { Invoices, Payments }
