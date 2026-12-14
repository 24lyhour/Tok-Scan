import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, superAdminOnly, tenantManagers } from '@/modules/core/payload'

import { SELF_SERVE_PLANS } from '../plan-invoices/constants'
import { PLAN_AUTOPAY_METHODS, PLAN_AUTOPAY_STATUSES, PLAN_AUTOPAY_STOPS } from './constants'

/**
 * A restaurant's auto-renew (ABA Credentials on File, decided 2026-12-12): the card / ABA account
 * it saved at ABA while paying a monthly plan, which tok-scan's server charges each month. One per
 * restaurant (`customerId`, ABA's ctid), organization-scoped. ABA's token (`pwt`) is encrypted and hidden — never
 * sent by the API, not even to tok-scan staff; only the server reads it to charge. The owner reads
 * the rest (card type, last 4 digits, status); nobody writes through the API.
 */
export const PlanAutopay: CollectionConfig = {
     slug: 'plan-autopay',
     typescript: { interface: 'PlanAutopay' },
     admin: {
          group: ADMIN_GROUPS.platform,
          useAsTitle: 'customerId',
          defaultColumns: ['customerId', 'tenant', 'plan', 'amount', 'status', 'lastChargedAt'],
     },
     access: {
          read: tenantManagers,
          create: superAdminOnly,
          update: superAdminOnly,
          delete: superAdminOnly,
     },
     fields: [
          // ABA's `ctid` for this restaurant (tsorg0007): 5–24 letters / digits. Not named ctid:
          // that is a PostgreSQL system column
          { name: 'customerId', type: 'text', required: true, unique: true, index: true },
          // ABA's token for the saved card, encrypted (payment-methods' secret)
          { name: 'pwt', type: 'text', hidden: true },
          {
               name: 'status',
               type: 'select',
               required: true,
               defaultValue: 'pending',
               options: [...PLAN_AUTOPAY_STATUSES],
               index: true,
          },
          { name: 'stopped', type: 'select', options: [...PLAN_AUTOPAY_STOPS] },
          // Saved with a first payment (fixed monthly: MITR_FIX) or linked without paying
          // (Link card / Link account: charged as MITU_FLEX)
          {
               name: 'method',
               type: 'select',
               required: true,
               defaultValue: 'subscription',
               options: [...PLAN_AUTOPAY_METHODS],
          },
          // A link's request_id: ABA's token callback / Get token details name it
          { name: 'requestId', type: 'text', index: true, maxLength: 24 },
          // What is charged each month: fixed at ABA when the card was saved
          { name: 'plan', type: 'select', required: true, options: [...SELF_SERVE_PLANS] },
          { name: 'amount', type: 'number', required: true, min: 0 },
          // The first payment, which saved the card (none when linked)
          { name: 'tranId', type: 'text', index: true },
          // As ABA describes it: Visa, MC, CUP, JCB, ABA ACCOUNT · last 4 digits · until when
          { name: 'cardType', type: 'text', maxLength: 30 },
          { name: 'last4', type: 'text', maxLength: 4 },
          { name: 'expiresAt', type: 'date' },
          { name: 'failures', type: 'number', defaultValue: 0, min: 0 },
          { name: 'lastTriedAt', type: 'date' },
          { name: 'lastChargedAt', type: 'date' },
          { name: 'lastError', type: 'text', maxLength: 200 },
          // Reminder emails, each sent once (server/reminders.ts): the period end the "charged
          // soon" email was sent for, and the card expiry the "card expires" email (30 days
          // before), its last reminder (3 days before) and "card expired" were sent for
          { name: 'remindedFor', type: 'date' },
          { name: 'expiryWarnedFor', type: 'date' },
          { name: 'expiryFinalWarnedFor', type: 'date' },
          { name: 'expiredWarnedFor', type: 'date' },
     ],
}
