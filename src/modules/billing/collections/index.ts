/** Billing data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { CashDrawers } from './cash-drawers/collection'
import { CashMovements } from './cash-movements/collection'
import { CustomerDisplays } from './customer-displays/collection'
import { Discounts } from './discounts/collection'
import { Invoices } from './invoices/collection'
import { Payments } from './payments/collection'
import { Refunds } from './refunds/collection'

export const billingCollections: CollectionConfig[] = [
     Invoices,
     Payments,
     CashDrawers,
     CashMovements,
     Discounts,
     Refunds,
     CustomerDisplays,
]

/** Outlet-level: the multi-tenant plugin adds `tenant` and scopes every read and write. */
export const billingTenantScoped = {
     invoices: {},
     payments: {},
     'cash-drawers': {},
     'cash-movements': {},
     discounts: {},
     refunds: {},
     'customer-displays': {},
}

export { CashDrawers, CashMovements, CustomerDisplays, Discounts, Invoices, Payments, Refunds }
