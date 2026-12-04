import 'server-only'

import type { Payload, PayloadRequest } from 'payload'

import { SERVER_WRITE } from '../collections/server-write'

/**
 * Billing marks the orders it billed as paid (`paidAt`). Written by tok-scan's server after Billing
 * checked who may take payments — inside Billing's database transaction (`req`), so the invoice,
 * its payment and the paid orders are saved together or not at all.
 */
export async function markOrdersPaid(
     payload: Payload,
     orderIds: readonly number[],
     at: string,
     req?: Partial<PayloadRequest>,
) {
     for (const id of orderIds) {
          await payload.update({
               collection: 'orders',
               id,
               data: { paidAt: at },
               depth: 0,
               overrideAccess: true,
               context: SERVER_WRITE,
               req,
          })
     }
}
