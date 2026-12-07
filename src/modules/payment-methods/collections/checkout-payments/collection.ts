import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'

import { CHECKOUT_PAYMENT_LIMITS, CHECKOUT_PAYMENT_STATUSES } from './constants'

/**
 * Checkout payments (payment-methods module). Organization-scoped: the multi-tenant plugin adds `tenant`
 * (../index.ts → tenant scope). Access rules only from @/modules/core (ARCHITECTURE rule 6);
 * limits from constants.ts, so the form and the database can't drift.
 */
export const CheckoutPayments: CollectionConfig = {
     slug: 'checkout-payments',
     typescript: { interface: 'CheckoutPayment' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'name',
          defaultColumns: ['name', 'status', 'tenant'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: { beforeChange: [requireTenantManager] },
     fields: [
          { name: 'name', type: 'text', required: true, maxLength: CHECKOUT_PAYMENT_LIMITS.name },
          {
               name: 'status',
               type: 'select',
               defaultValue: 'active',
               options: [...CHECKOUT_PAYMENT_STATUSES],
               index: true,
          },
     ],
}
