import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'

import type { CheckoutPaymentRow } from '../types/checkout-payment'

/**
 * The organization's checkout payments, newest first — read as the signed-in user (access rules
 * apply) and filtered by tenant explicitly (Module 14 §5.2).
 */
export async function loadCheckoutPayments(
     payload: Payload,
     user: OrgContext['user'],
     organizationId: number,
): Promise<CheckoutPaymentRow[]> {
     const { docs } = await payload.find({
          collection: 'checkout-payments',
          where: { tenant: { equals: organizationId }, status: { not_equals: 'archived' } },
          sort: '-createdAt',
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return docs.map(({ id, name, status }) => ({ id, name, status }))
}
