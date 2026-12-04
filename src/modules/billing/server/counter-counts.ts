import 'server-only'

import { startOfRestaurantDay } from '@/modules/ordering/rules'
import type { OrgContext } from '@/modules/tenancy'
import { businessDayStart, shiftsFor } from '@/modules/tenancy/rules'
import { relationId } from '@/shared/lib/payload'

/** The counter tabs' badges: open tables (POS), orders in progress, invoices paid today */
export type CounterCounts = { pos: number; orders: number; pay: number }

/**
 * The numbers on the counter tabs (POS · Orders · Paid today) for this branch, read as the
 * signed-in person (access rules apply). POS and Orders count today's business day only, like the
 * pages: a visit left open from an earlier day (started before today, no order since) is under
 * "Earlier days", never in the badge.
 */
export async function loadCounterCounts({
     payload,
     user,
     organization,
     outlet,
}: Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>): Promise<CounterCounts> {
     const readAs = { user, overrideAccess: false } as const
     const scope = { tenant: { equals: organization.id }, outlet: { equals: outlet.id } }
     const since = new Date(
          businessDayStart(Date.now(), shiftsFor(organization, outlet)),
     ).toISOString()
     const open = { ...scope, status: { not_equals: 'closed' } } as const
     const [startedToday, startedBefore, orders, pay] = await Promise.all([
          payload.count({
               collection: 'table-sessions',
               where: { ...open, startedAt: { greater_than_equal: since } },
               ...readAs,
          }),
          // Started before today: still today's only if an order came in since (few, if any)
          payload.find({
               collection: 'table-sessions',
               where: { ...open, startedAt: { less_than: since } },
               select: { startedAt: true },
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          payload.count({
               collection: 'orders',
               where: {
                    ...scope,
                    status: { in: ['pending', 'confirmed', 'preparing', 'ready'] },
                    placedAt: { greater_than_equal: since },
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
     const carriedOver = startedBefore.docs.length
          ? new Set(
                 (
                      await payload.find({
                           collection: 'orders',
                           where: {
                                ...scope,
                                session: { in: startedBefore.docs.map((s) => s.id) },
                                placedAt: { greater_than_equal: since },
                           },
                           select: { session: true },
                           pagination: false,
                           depth: 0,
                           ...readAs,
                      })
                 ).docs.map((o) => relationId(o.session)),
            ).size
          : 0
     return {
          pos: startedToday.totalDocs + carriedOver,
          orders: orders.totalDocs,
          pay: pay.totalDocs,
     }
}
