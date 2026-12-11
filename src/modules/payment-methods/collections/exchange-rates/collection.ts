import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'

import { EXCHANGE_RATE_LIMITS } from '../../validation/exchange-rate.schema'
import { EXCHANGE_RATE_SOURCES } from './constants'

/**
 * Exchange rates of a branch (Settings → Payments, decided 2026-12-11): a list the owner adds to,
 * edits, deletes and "uses from today". The rate in use is the row with the latest `activeFrom` —
 * no new rate, the last one stays in use. It's copied to the branch (`outlets.currency.exchangeRate`)
 * on every change, so the POS, bills and Riel prices read one number. On Automatic the daily job
 * adds a `market` row when the rounded market rate changes. Tenant-scoped: the plugin adds `tenant`.
 */
export const ExchangeRates: CollectionConfig = {
     slug: 'exchange-rates',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'rate',
          defaultColumns: ['outlet', 'rate', 'activeFrom', 'source'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: { beforeChange: [requireTenantManager] },
     fields: [
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
          },
          {
               name: 'rate',
               type: 'number',
               required: true,
               min: EXCHANGE_RATE_LIMITS.min,
               max: EXCHANGE_RATE_LIMITS.max,
               admin: { description: 'KHR per 1 USD' },
          },
          {
               // In use from this moment until a newer row's
               name: 'activeFrom',
               type: 'date',
               required: true,
               index: true,
               admin: { date: { pickerAppearance: 'dayAndTime' } },
          },
          {
               name: 'source',
               type: 'select',
               required: true,
               defaultValue: 'manual',
               options: [...EXCHANGE_RATE_SOURCES],
          },
          {
               // Market rows: the market rate before rounding and adjustment
               name: 'marketRate',
               type: 'number',
               admin: { readOnly: true },
          },
     ],
}
