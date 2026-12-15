import 'server-only'

import type { Payload } from 'payload'

import {
     type CheckoutPaymentStatus,
     closeAbaTransaction,
     loadAbaAccount,
} from '@/modules/payment-methods'
import type { CheckoutPayment } from '@/payload-types'

import { settleCheckout } from './settle'

/**
 * Stops an ABA QR still waiting: closes it at ABA first (a payment after that is rejected), then
 * asks ABA once more — paid just before → 'paid'; else it is marked cancelled. 'unreachable' when
 * ABA can't be reached to close it: the QR stays (never given up while it could still be paid).
 * Used by "Cancel QR" and, for the counter's own QR, by taking another payment (2026-12-15).
 */
export async function cancelCheckout(
     payload: Payload,
     organizationId: number,
     checkout: CheckoutPayment,
): Promise<CheckoutPaymentStatus | 'unreachable'> {
     const account = await loadAbaAccount(payload, organizationId, { any: true })
     if (!account || !(await closeAbaTransaction(account, checkout.tranId))) return 'unreachable'
     const status = await settleCheckout(payload, checkout)
     if (status !== 'pending') return status
     await payload.update({
          collection: 'checkout-payments',
          id: checkout.id,
          data: { status: 'cancelled' },
          depth: 0,
          overrideAccess: true,
     })
     return 'cancelled'
}
