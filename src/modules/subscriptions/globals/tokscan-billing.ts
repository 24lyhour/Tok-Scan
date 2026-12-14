import type { FieldAccess, GlobalConfig } from 'payload'

import { superAdminOnly } from '@/modules/core/payload'
import { encryptSecret, isEncrypted } from '@/modules/payment-methods/payload'

import { GATEWAY_LIMITS } from '../collections/plan-invoices/constants'

const nobodyReads: FieldAccess = () => false

/**
 * tok-scan's OWN payment account — where restaurants pay their plan (Plan & billing). ONE record
 * for the whole platform, set by tok-scan staff in the console (Payment gateways), never by a
 * restaurant, and separate from every restaurant's ABA account (theirs take guests' bills).
 *
 * The API key is encrypted before it is saved (same as restaurants' keys) and never read back
 * to a browser. Restaurants can pay online only when it is switched on, which needs a successful
 * Test connection first — and then only the ways to pay switched on (offerKhqr …).
 */
export const TokscanBilling: GlobalConfig = {
     slug: 'tokscan-billing',
     label: 'tok-scan billing account',
     admin: { group: 'Platform', hidden: true },
     access: { read: superAdminOnly, update: superAdminOnly },
     hooks: {
          beforeChange: [
               ({ data }) => {
                    // Encrypted before it is saved; an empty key keeps the saved one
                    if (
                         typeof data.abaApiKey === 'string' &&
                         data.abaApiKey &&
                         !isEncrypted(data.abaApiKey)
                    ) {
                         data.abaApiKey = encryptSecret(data.abaApiKey)
                    } else if (data.abaApiKey === '') {
                         delete data.abaApiKey
                    }
                    return data
               },
          ],
     },
     fields: [
          {
               name: 'abaMerchantId',
               type: 'text',
               maxLength: GATEWAY_LIMITS.merchantId,
          },
          {
               name: 'abaApiKey',
               type: 'text',
               access: { read: nobodyReads },
               admin: { hidden: true },
          },
          /** ABA's test system (no real money) */
          { name: 'abaSandbox', type: 'checkbox', defaultValue: true },
          /** Restaurants see "Pay with ABA KHQR" only when on (after a successful test) */
          { name: 'abaActive', type: 'checkbox', defaultValue: false },
          /**
           * Which ways to pay owners are offered (console → Payment methods), each only while online
           * payment is on. ABA enables each on the merchant account separately: one ABA hasn't
           * enabled is switched off here. Bank transfer is always offered.
           */
          { name: 'offerKhqr', type: 'checkbox', defaultValue: true },
          { name: 'offerAbaPay', type: 'checkbox', defaultValue: true },
          { name: 'offerCards', type: 'checkbox', defaultValue: true },
          /** Saving a card / ABA account (Credentials on File); saved ones keep renewing when off */
          { name: 'offerAutoRenew', type: 'checkbox', defaultValue: true },
          /** The last Test connection */
          { name: 'checkedAt', type: 'date' },
          { name: 'checkOk', type: 'checkbox' },
          { name: 'checkMessage', type: 'text', maxLength: 300 },
          /** Shown to owners under "Or pay by bank transfer" (bank, account, name) */
          {
               name: 'bankTransfer',
               type: 'textarea',
               maxLength: GATEWAY_LIMITS.bankTransfer,
          },
     ],
}
