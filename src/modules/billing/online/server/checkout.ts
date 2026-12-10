import 'server-only'

import type { Payload, Where } from 'payload'

import type { CheckoutPayment } from '@/payload-types'

/** The name online payments are saved under (invoice and payment `by`, the visit's closer) */
export const ONLINE_PAYER = 'ABA PayWay'

/** A late bank confirmation is still waited for this long after the QR ran out */
export const LATE_CONFIRMATION_MS = 2 * 60_000

/**
 * A checkout still without its QR this long after Pay (ABA never answered, or the server stopped
 * mid-way) can't be paid: it no longer blocks the guest or the counter. Longer than ABA's timeout.
 */
const NO_QR_MS = 30_000

/**
 * The checkout still waiting for the bank, newest first — of a visit, or holding an order: pending,
 * its QR not run out for longer than LATE_CONFIRMATION_MS (after that, settling marks it expired),
 * and showing a QR, in ABA's window (web), or just asked for
 */
export async function findPendingCheckout(
     payload: Payload,
     of: number | { order: number },
     now = new Date(),
): Promise<CheckoutPayment | null> {
     const { docs } = await payload.find({
          collection: 'checkout-payments',
          where: {
               ...(typeof of === 'number'
                    ? { session: { equals: of } }
                    : { orders: { in: [of.order] } }),
               status: { equals: 'pending' },
               expiresAt: {
                    greater_than: new Date(now.getTime() - LATE_CONFIRMATION_MS).toISOString(),
               },
               or: [
                    { qrString: { exists: true } },
                    // ABA's window in the guest's browser: no QR here, waited for all the same
                    { flow: { equals: 'web' } },
                    {
                         createdAt: {
                              greater_than: new Date(now.getTime() - NO_QR_MS).toISOString(),
                         },
                    },
               ],
          } satisfies Where,
          sort: '-createdAt',
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0] ?? null
}

/**
 * Is the guest paying online right now — for this visit, or for this order? (Module 4 §3: the
 * counter neither takes payment nor changes the bill meanwhile)
 */
export async function onlinePaymentPending(
     payload: Payload,
     of: number | { order: number },
): Promise<boolean> {
     return (await findPendingCheckout(payload, of)) !== null
}
