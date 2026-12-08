import 'server-only'

import type { Payload } from 'payload'

import type { CheckoutPayment } from '@/payload-types'

/** The name online payments are saved under (invoice and payment `by`, the visit's closer) */
export const ONLINE_PAYER = 'ABA PayWay'

/** A late bank confirmation is still waited for this long after the QR ran out */
export const LATE_CONFIRMATION_MS = 2 * 60_000

/**
 * The visit's checkout still waiting for the bank, newest first: pending, and its QR not run out
 * for longer than LATE_CONFIRMATION_MS (after that, settling marks it expired)
 */
export async function findPendingCheckout(
     payload: Payload,
     sessionId: number,
     now = new Date(),
): Promise<CheckoutPayment | null> {
     const { docs } = await payload.find({
          collection: 'checkout-payments',
          where: {
               session: { equals: sessionId },
               status: { equals: 'pending' },
               expiresAt: {
                    greater_than: new Date(now.getTime() - LATE_CONFIRMATION_MS).toISOString(),
               },
          },
          sort: '-createdAt',
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0] ?? null
}

/** Is the guest paying this visit online right now? (Module 4 §3: the counter waits) */
export async function onlinePaymentPending(payload: Payload, sessionId: number): Promise<boolean> {
     return (await findPendingCheckout(payload, sessionId)) !== null
}
