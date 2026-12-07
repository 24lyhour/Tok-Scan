import 'server-only'

import type { Payload } from 'payload'

import { addDays } from '@/modules/tenancy/rules'
import { loadDrawerActivity } from '@/modules/billing'
import type { DrawerTotals } from '@/modules/billing/rules'
import type { CashDrawer, User } from '@/payload-types'

/** A cash drawer as the report shows it (its branch, and the totals saved when it was closed) */
export type DrawerReportRow = Pick<
     CashDrawer,
     | 'id'
     | 'status'
     | 'openedAt'
     | 'openedBy'
     | 'closedAt'
     | 'closedBy'
     | 'float'
     | 'floatKhr'
     | 'cashSales'
     | 'cashSalesKhr'
     | 'payIns'
     | 'payInsKhr'
     | 'payOuts'
     | 'payOutsKhr'
     | 'refunds'
     | 'expected'
     | 'expectedKhr'
     | 'counted'
     | 'countedKhr'
     | 'difference'
     | 'differenceKhr'
     | 'note'
     | 'handedTo'
     | 'continuedFromBy'
     | 'handoverAdded'
     | 'handoverAddedKhr'
> & {
     outletId: number
     /** A drawer still open: its totals so far (cash sales, pay in / out, expected) */
     live: DrawerTotals | null
}

/**
 * The cash drawers opened on these days (at the restaurant, UTC+7) at these branches, newest
 * first — read as the signed-in person (the drawers are written only by billing's server). A
 * drawer still open comes with its totals so far (decided 2026-12-07), so a handover's add-on and
 * the day's cash show before it is closed.
 */
export async function loadDrawerReport(
     payload: Payload,
     user: User,
     scope: { organizationId: number; outletIds: number[]; from: string; to: string },
): Promise<DrawerReportRow[]> {
     if (scope.outletIds.length === 0) return []
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               tenant: { equals: scope.organizationId },
               outlet: { in: scope.outletIds },
               openedAt: {
                    greater_than_equal: `${scope.from}T00:00:00+07:00`,
                    less_than: `${addDays(scope.to, 1)}T00:00:00+07:00`,
               },
          },
          sort: '-openedAt',
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     const read = { user, overrideAccess: false } as const
     const live = new Map(
          await Promise.all(
               docs
                    .filter((d) => d.status === 'open')
                    .map(async (d) => {
                         const outletId = typeof d.outlet === 'number' ? d.outlet : d.outlet.id
                         const { totals } = await loadDrawerActivity(
                              payload,
                              { organizationId: scope.organizationId, outletId },
                              d,
                              read,
                         )
                         return [d.id, totals] as const
                    }),
          ),
     )
     return docs.map((d) => ({
          id: d.id,
          live: live.get(d.id) ?? null,
          outletId: typeof d.outlet === 'number' ? d.outlet : d.outlet.id,
          status: d.status,
          openedAt: d.openedAt,
          openedBy: d.openedBy,
          closedAt: d.closedAt,
          closedBy: d.closedBy,
          float: d.float,
          floatKhr: d.floatKhr,
          cashSales: d.cashSales,
          cashSalesKhr: d.cashSalesKhr,
          payIns: d.payIns,
          payInsKhr: d.payInsKhr,
          payOuts: d.payOuts,
          payOutsKhr: d.payOutsKhr,
          refunds: d.refunds,
          expected: d.expected,
          expectedKhr: d.expectedKhr,
          counted: d.counted,
          countedKhr: d.countedKhr,
          difference: d.difference,
          differenceKhr: d.differenceKhr,
          note: d.note,
          handedTo: d.handedTo,
          continuedFromBy: d.continuedFromBy,
          handoverAdded: d.handoverAdded,
          handoverAddedKhr: d.handoverAddedKhr,
     }))
}
