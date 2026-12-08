import type { CollectionConfig, FieldAccess } from 'payload'

import {
     ADMIN_GROUPS,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
} from '@/modules/core/payload'

import { encryptSecret, isEncrypted } from '../../server/secret'
import { PAYMENT_METHOD_LIMITS, PAYMENT_PROVIDERS } from './constants'

/** The API key is never sent back — not even to the owner: only tok-scan's server reads it */
const nobodyReads: FieldAccess = () => false

/**
 * Payment methods (Module 4, decided 2026-12-07): a restaurant's own online gateway — today ABA
 * PayWay: its merchant ID and API key (encrypted at rest, never read back), sandbox or live, on /
 * off. Guests' money goes straight to the restaurant's merchant account; tok-scan never holds it.
 * One row per provider per restaurant. Owner / admin only.
 */
export const PaymentMethods: CollectionConfig = {
     slug: 'payment-methods',
     typescript: { interface: 'PaymentMethodSetting' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'provider',
          defaultColumns: ['provider', 'merchantId', 'sandbox', 'active', 'tenant'],
     },
     access: {
          read: tenantManagers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: {
          beforeChange: [
               requireTenantManager,
               ({ data }) => {
                    // Encrypted before it is saved; an empty key on an update keeps the saved one
                    if (
                         typeof data.apiKey === 'string' &&
                         data.apiKey &&
                         !isEncrypted(data.apiKey)
                    ) {
                         data.apiKey = encryptSecret(data.apiKey)
                    } else if (data.apiKey === '') {
                         delete data.apiKey
                    }
                    return data
               },
          ],
     },
     fields: [
          {
               name: 'provider',
               type: 'select',
               options: [...PAYMENT_PROVIDERS],
               defaultValue: 'aba_payway',
               required: true,
               index: true,
          },
          {
               name: 'merchantId',
               type: 'text',
               required: true,
               maxLength: PAYMENT_METHOD_LIMITS.merchantId,
          },
          {
               // AES-256-GCM, see server/secret.ts
               // Required on the first save (checked by the action); an update may leave it out
               name: 'apiKey',
               type: 'text',
               access: { read: nobodyReads },
               admin: { hidden: true },
          },
          /** ABA's test system (no real money) */
          { name: 'sandbox', type: 'checkbox', defaultValue: true },
          /** Guests see "Pay with ABA" only when on */
          { name: 'active', type: 'checkbox', defaultValue: false },
          /** The last "Test connection" */
          { name: 'checkedAt', type: 'date' },
          { name: 'checkOk', type: 'checkbox' },
          { name: 'checkMessage', type: 'text' },
     ],
}
