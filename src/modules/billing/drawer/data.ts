import 'server-only'

import type { OrgContext } from '@/modules/tenancy'
import type { CashDrawer } from '@/payload-types'

import type { CashCurrency, MovementKind } from '../collections/cash-movements/constants'
import type { DrawerTotals } from '../logic/drawer'
import { findOpenDrawer, loadDrawerActivity } from '../server/drawer'

/** The open drawer, as the Cash drawer page and the Billing page show it */
export type OpenDrawer = {
     id: number
     openedAt: string
     openedBy: string
     totals: DrawerTotals
     /** Cash payments taken into it */
     sales: number
     /** Those payments: the bill, what was handed over and the change given back (oldest first) */
     payments: {
          at: string
          by: string
          invoice: string
          amount: number
          received: number
          change: number
          receivedKhr: number
          changeKhr: number
     }[]
     movements: {
          at: string
          kind: MovementKind
          currency: CashCurrency
          amount: number
          reason: string
          by: string
     }[]
}

export type ClosedDrawer = Pick<
     CashDrawer,
     | 'id'
     | 'openedAt'
     | 'closedAt'
     | 'closedBy'
     | 'float'
     | 'floatKhr'
     | 'expected'
     | 'counted'
     | 'difference'
     | 'countedKhr'
     | 'expectedKhr'
     | 'differenceKhr'
     | 'note'
>

type Reader = Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>

/** The branch's open drawer with its running totals and pay ins / outs, or null when closed */
export async function loadOpenDrawer({
     payload,
     user,
     organization,
     outlet,
}: Reader): Promise<OpenDrawer | null> {
     const scope = { organizationId: organization.id, outletId: outlet.id }
     const readAs = { user, overrideAccess: false } as const
     const drawer = await findOpenDrawer(payload, scope, readAs)
     if (!drawer) return null
     const { movements, payments, sales, totals } = await loadDrawerActivity(
          payload,
          scope,
          drawer,
          readAs,
     )
     const invoiceIds = payments.flatMap((p) => (p.invoiceId ? [p.invoiceId] : []))
     const invoices = invoiceIds.length
          ? await payload.find({
                 collection: 'invoices',
                 where: { tenant: { equals: organization.id }, id: { in: invoiceIds } },
                 select: { number: true },
                 pagination: false,
                 depth: 0,
                 ...readAs,
            })
          : null
     const numberOf = new Map((invoices?.docs ?? []).map((i) => [i.id, i.number]))
     return {
          id: drawer.id,
          openedAt: drawer.openedAt,
          openedBy: drawer.openedBy,
          totals,
          sales,
          payments: payments.map(({ invoiceId, ...p }) => ({
               ...p,
               invoice: (invoiceId && numberOf.get(invoiceId)) || '',
          })),
          movements: movements.map((m) => ({
               at: m.at,
               kind: m.kind,
               currency: m.currency ?? 'USD',
               amount: m.amount,
               reason: m.reason,
               by: m.by,
          })),
     }
}

/** The branch's last closed drawers, newest first */
export async function loadClosedDrawers(
     { payload, user, organization, outlet }: Reader,
     limit = 20,
): Promise<ClosedDrawer[]> {
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               tenant: { equals: organization.id },
               outlet: { equals: outlet.id },
               status: { equals: 'closed' },
          },
          sort: '-closedAt',
          limit,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return docs.map((d) => ({
          id: d.id,
          openedAt: d.openedAt,
          closedAt: d.closedAt,
          closedBy: d.closedBy,
          float: d.float,
          floatKhr: d.floatKhr,
          expected: d.expected,
          counted: d.counted,
          difference: d.difference,
          countedKhr: d.countedKhr,
          // Empty on drawers closed before Riel was kept apart (one total then)
          expectedKhr: d.expectedKhr,
          differenceKhr: d.differenceKhr,
          note: d.note,
     }))
}
