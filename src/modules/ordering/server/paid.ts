import 'server-only'

import type { Payload } from 'payload'

import { SERVER_WRITE } from '../collections/server-write'

/**
 * Billing marks the orders it billed as paid (`paidAt`). Written by tok-scan's server after Billing
 * checked who may take payments.
 */
export async function markOrdersPaid(payload: Payload, orderIds: readonly number[], at: string) {
     for (const id of orderIds) {
          await payload.update({
               collection: 'orders',
               id,
               data: { paidAt: at },
               depth: 0,
               overrideAccess: true,
               context: SERVER_WRITE,
          })
     }
}
