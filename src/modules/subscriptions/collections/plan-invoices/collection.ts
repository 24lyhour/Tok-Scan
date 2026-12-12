import type { CollectionConfig } from 'payload'

import { PLAN_PERIODS } from '@/modules/core'
import { ADMIN_GROUPS, superAdminOnly, tenantManagers } from '@/modules/core/payload'

import {
     PLAN_INVOICE_KINDS,
     PLAN_INVOICE_LIMITS,
     PLAN_INVOICE_STATUSES,
     PLAN_PAID_VIA,
     SELF_SERVE_PLANS,
} from './constants'

/**
 * tok-scan's invoices to a restaurant for its plan (Settings → Plan & billing). Organization-scoped
 * (the multi-tenant plugin adds `tenant`). The owner / admins read their own; nobody writes through
 * the API but tok-scan staff — invoices are created, paid and voided by the server (full access,
 * after its own checks), so an owner can never mark one paid or change an amount.
 */
export const PlanInvoices: CollectionConfig = {
     slug: 'plan-invoices',
     typescript: { interface: 'PlanInvoice' },
     admin: {
          group: ADMIN_GROUPS.platform,
          useAsTitle: 'number',
          defaultColumns: ['number', 'tenant', 'plan', 'period', 'amount', 'status', 'createdAt'],
     },
     access: {
          read: tenantManagers,
          create: superAdminOnly,
          update: superAdminOnly,
          delete: superAdminOnly,
     },
     fields: [
          { name: 'number', type: 'text', required: true, unique: true, index: true },
          { name: 'plan', type: 'select', required: true, options: [...SELF_SERVE_PLANS] },
          { name: 'period', type: 'select', required: true, options: [...PLAN_PERIODS] },
          { name: 'kind', type: 'select', required: true, options: [...PLAN_INVOICE_KINDS] },
          // US dollars: what is charged (after `credit`), the plan's full price, and the part of
          // the current plan not used yet (an upgrade pays only the difference)
          { name: 'amount', type: 'number', required: true, min: 0 },
          { name: 'listPrice', type: 'number', required: true, min: 0 },
          { name: 'credit', type: 'number', min: 0, defaultValue: 0 },
          { name: 'periodStart', type: 'date', required: true },
          { name: 'periodEnd', type: 'date', required: true },
          {
               name: 'status',
               type: 'select',
               required: true,
               defaultValue: 'unpaid',
               options: [...PLAN_INVOICE_STATUSES],
               index: true,
          },
          // Paid: when, how, the bank's or tok-scan's reference, and who marked it (manual)
          { name: 'paidAt', type: 'date' },
          { name: 'paidVia', type: 'select', options: [...PLAN_PAID_VIA] },
          { name: 'reference', type: 'text', maxLength: PLAN_INVOICE_LIMITS.reference },
          { name: 'markedBy', type: 'text' },
          // A paid `scheduled` invoice waits for its start; true once the plan has switched
          { name: 'applied', type: 'checkbox', defaultValue: false, index: true },
          // The ABA payment being waited for (tok-scan's own ABA account), at most one at a time
          { name: 'tranId', type: 'text', index: true },
          { name: 'qrString', type: 'text' },
          { name: 'deeplink', type: 'text' },
          { name: 'payExpiresAt', type: 'date' },
     ],
}
