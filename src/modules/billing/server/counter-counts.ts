import 'server-only'

import { startOfRestaurantDay } from '@/modules/ordering/rules'
import type { OrgContext } from '@/modules/tenancy'

/** The counter tabs' badges: open tables (POS), orders in progress, invoices paid today */
export type CounterCounts = { pos: number; orders: number; pay: number }

/**
 * The numbers on the counter tabs (POS · Orders · Paid today) for this branch, read as the
 * signed-in person (access rules apply). Three counts, no documents.
 */
export async function loadCounterCounts({
     payload,
     user,
     organization,
     outlet,
}: Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>): Promise<CounterCounts> {
     const readAs = { user, overrideAccess: false } as const
     const scope = { tenant: { equals: organization.id }, outlet: { equals: outlet.id } }
     const [pos, orders, pay] = await Promise.all([
          payload.count({
               collection: 'table-sessions',
               where: { ...scope, status: { not_equals: 'closed' } },
               ...readAs,
          }),
          payload.count({
               collection: 'orders',
               where: {
                    ...scope,
                    status: { in: ['pending', 'confirmed', 'preparing', 'ready'] },
               },
               ...readAs,
          }),
          payload.count({
               collection: 'invoices',
               where: {
                    ...scope,
                    status: { in: ['paid', 'refunded'] },
                    paidAt: { greater_than_equal: startOfRestaurantDay().toISOString() },
               },
               ...readAs,
          }),
     ])
     return { pos: pos.totalDocs, orders: orders.totalDocs, pay: pay.totalDocs }
}
