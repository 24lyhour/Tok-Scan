import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'

import {
     CHECKOUT_FLOWS,
     CHECKOUT_PAYMENT_LIMITS,
     CHECKOUT_PAYMENT_STATUSES,
     CHECKOUT_SOURCES,
} from './constants'

/**
 * Checkout payments (Module 4 spec §3): one per ABA QR — the guest's "Pay" on their bill, or the
 * cashier's "Show ABA QR" at the counter (`source`) — what ABA PayWay was asked to
 * collect for a visit (its orders, the amount), the QR it answered, and how it ended. Written only
 * by tok-scan's server (billing/online); staff read them. Scoped to the organization (`tenant`,
 * added by the multi-tenant plugin) and the branch (`outlet`).
 */
export const CheckoutPayments: CollectionConfig = {
     slug: 'checkout-payments',
     typescript: { interface: 'CheckoutPayment' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'tranId',
          defaultColumns: ['tranId', 'amount', 'status', 'createdAt', 'tenant'],
     },
     access: { read: tenantMembers, create: nobody, update: nobody, delete: nobody },
     fields: [
          {
               name: 'tranId',
               type: 'text',
               required: true,
               unique: true,
               maxLength: CHECKOUT_PAYMENT_LIMITS.tranId,
          },
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
          },
          {
               name: 'session',
               type: 'relationship',
               relationTo: 'table-sessions',
               required: true,
               index: true,
          },
          /** Exactly the orders this payment bills */
          { name: 'orders', type: 'relationship', relationTo: 'orders', hasMany: true },
          /** Same key as the invoice it becomes (billing's billKeyOf) */
          { name: 'billKey', type: 'text', required: true, index: true },
          /** USD, what ABA was asked for */
          { name: 'amount', type: 'number', required: true, min: 0 },
          {
               name: 'status',
               type: 'select',
               options: [...CHECKOUT_PAYMENT_STATUSES],
               defaultValue: 'pending',
               required: true,
               index: true,
          },
          { name: 'expiresAt', type: 'date', required: true },
          {
               name: 'source',
               type: 'select',
               options: [...CHECKOUT_SOURCES],
               defaultValue: 'guest',
               required: true,
          },
          /** qr: tok-scan shows ABA's QR · web: ABA's checkout window in the guest's browser */
          {
               name: 'flow',
               type: 'select',
               options: [...CHECKOUT_FLOWS],
               defaultValue: 'qr',
               required: true,
          },
          /** ABA's answer: the KHQR text, the ABA Mobile link and ABA's QR page (the link's fallback) */
          { name: 'qrString', type: 'text' },
          { name: 'deeplink', type: 'text' },
          { name: 'checkoutUrl', type: 'text' },
          /** Once paid */
          { name: 'invoice', type: 'relationship', relationTo: 'invoices' },
          { name: 'apv', type: 'text' },
          { name: 'paidAt', type: 'date' },
          /** ABA's last answer */
          { name: 'message', type: 'text', maxLength: CHECKOUT_PAYMENT_LIMITS.message },
     ],
}
