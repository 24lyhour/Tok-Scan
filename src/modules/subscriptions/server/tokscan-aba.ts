import 'server-only'

import type { Payload } from 'payload'

import { type AbaAccount, abaFakeMode } from '@/modules/payment-methods'

/**
 * tok-scan's OWN ABA PayWay account — the one restaurants pay their plan into. Separate from every
 * restaurant's ABA account (theirs take their guests' bills, saved encrypted in Settings →
 * Payments): this one comes only from the server's environment, set by tok-scan:
 *
 *   TOKSCAN_ABA_MERCHANT_ID   the merchant id ABA gave tok-scan
 *   TOKSCAN_ABA_API_KEY       its API key (never sent to a browser)
 *   TOKSCAN_ABA_SANDBOX=1     ABA's sandbox while testing
 *
 * Not set → paying online is not offered (owners pay by transfer; tok-scan marks it paid).
 * Local testing: ABA_FAKE=1 gives a fake account (no money, "Simulate payment").
 */
export function tokscanAbaAccount(payload: Payload): AbaAccount | null {
     if (abaFakeMode()) {
          return {
               merchantId: 'tokscan-fake',
               apiKey: 'fake',
               sandbox: true,
               logger: payload.logger,
          }
     }
     const merchantId = process.env.TOKSCAN_ABA_MERCHANT_ID?.trim()
     const apiKey = process.env.TOKSCAN_ABA_API_KEY?.trim()
     if (!merchantId || !apiKey) return null
     return {
          merchantId,
          apiKey,
          sandbox: process.env.TOKSCAN_ABA_SANDBOX === '1',
          logger: payload.logger,
     }
}

/** Can restaurants pay their plan online right now? */
export const tokscanAbaReady = (payload: Payload) => tokscanAbaAccount(payload) !== null
