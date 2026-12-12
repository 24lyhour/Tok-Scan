import 'server-only'

import type { Payload } from 'payload'

import { subscriptionOf } from '../server/invoices'

/**
 * A restaurant's plan for tok-scan's console: what it is on, the invoice waiting for payment
 * (a bank transfer to mark paid) and the last one paid. Super-admin only — the caller checks.
 */
export async function loadOrgBilling(payload: Payload, organizationId: number) {
     const [org, open, paid] = await Promise.all([
          payload
               .findByID({
                    collection: 'organizations',
                    id: organizationId,
                    depth: 0,
                    overrideAccess: true,
               })
               .catch(() => null),
          payload.find({
               collection: 'plan-invoices',
               where: { tenant: { equals: organizationId }, status: { equals: 'unpaid' } },
               sort: '-createdAt',
               limit: 1,
               depth: 0,
               overrideAccess: true,
          }),
          payload.find({
               collection: 'plan-invoices',
               where: { tenant: { equals: organizationId }, status: { equals: 'paid' } },
               sort: '-paidAt',
               limit: 1,
               depth: 0,
               overrideAccess: true,
          }),
     ])
     if (!org) return null
     return {
          current: subscriptionOf(org),
          open: open.docs[0] ?? null,
          lastPaid: paid.docs[0] ?? null,
     }
}

export type OrgBilling = NonNullable<Awaited<ReturnType<typeof loadOrgBilling>>>
