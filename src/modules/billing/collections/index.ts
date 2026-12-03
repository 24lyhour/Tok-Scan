/** Billing data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { CashDrawers } from './cash-drawers/collection'
import { CashMovements } from './cash-movements/collection'
import { Invoices } from './invoices/collection'
import { Payments } from './payments/collection'

export const billingCollections: CollectionConfig[] = [
     Invoices,
     Payments,
     CashDrawers,
     CashMovements,
]

/** Outlet-level: the multi-tenant plugin adds `tenant` and scopes every read and write. */
export const billingTenantScoped = {
     invoices: {},
     payments: {},
     'cash-drawers': {},
     'cash-movements': {},
}

export { CashDrawers, CashMovements, Invoices, Payments }
