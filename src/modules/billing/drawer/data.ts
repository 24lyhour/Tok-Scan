import 'server-only'

import type { OrgContext } from '@/modules/tenancy'
import type { CashDrawer } from '@/payload-types'

import type { CashCurrency, MovementKind } from '../collections/cash-movements/constants'
import type { DrawerTotals } from '../logic/drawer'
import { findOpenDrawer, findOpenDrawers, holderOf, loadDrawerActivity } from '../server/drawer'

/** The open drawer, as the Cash drawer page and the Billing page show it */
export type OpenDrawer = {
     id: number
     openedAt: string
     openedBy: string
     /** A handover: whose drawer it went on from, and the cash added on top */
     continuedFromBy: string | null
     handoverAdded: number | null
     handoverAddedKhr: number | null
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
     | 'openedBy'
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
     | 'handedTo'
     | 'continuedFromBy'
     | 'handoverAdded'
     | 'handoverAddedKhr'
>

type Reader = Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet' | 'member' | 'can'>

/**
 * The signed-in person's open drawer (a drawer per cashier, decided 2026-12-04) with its running
 * totals and pay ins / outs, or null when theirs is closed
 */
export async function loadOpenDrawer(reader: Reader): Promise<OpenDrawer | null> {
     const { payload, user, organization, outlet } = reader
     const scope = { organizationId: organization.id, outletId: outlet.id }
     const drawer = await findOpenDrawer(
          payload,
          scope,
          { user, overrideAccess: false },
          holderOf(reader),
     )
     return drawer ? describeDrawer(reader, drawer) : null
}

/**
 * The branch's other open drawers (each cashier's). The owner and managers always see them — what
 * each should hold, Close for one a cashier left open. Everyone else only while their own is
 * closed: to go on with one (a handover, decided 2026-12-04).
 */
export async function loadOtherOpenDrawers(reader: Reader): Promise<OpenDrawer[]> {
     const { payload, user, organization, outlet } = reader
     const scope = { organizationId: organization.id, outletId: outlet.id }
     const readAs = { user, overrideAccess: false } as const
     const [mine, all] = await Promise.all([
          findOpenDrawer(payload, scope, readAs, holderOf(reader)),
          findOpenDrawers(payload, scope, readAs),
     ])
     if (mine && !reader.can.viewReports) return []
     return Promise.all(all.filter((d) => d.id !== mine?.id).map((d) => describeDrawer(reader, d)))
}

async function describeDrawer(
     { payload, user, organization, outlet }: Reader,
     drawer: CashDrawer,
): Promise<OpenDrawer> {
     const scope = { organizationId: organization.id, outletId: outlet.id }
     const readAs = { user, overrideAccess: false } as const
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
          continuedFromBy: drawer.continuedFromBy ?? null,
          handoverAdded: drawer.handoverAdded ?? null,
          handoverAddedKhr: drawer.handoverAddedKhr ?? null,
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

/**
 * The last closed drawers, newest first: a cashier's own; the owner and managers see everyone's
 */
export async function loadClosedDrawers(
     { payload, user, organization, outlet, member, can }: Reader,
     limit = 50,
): Promise<ClosedDrawer[]> {
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               tenant: { equals: organization.id },
               outlet: { equals: outlet.id },
               status: { equals: 'closed' },
               ...(can.viewReports ? {} : { openedStaff: { equals: member?.id ?? 0 } }),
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
          openedBy: d.openedBy,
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
          handedTo: d.handedTo,
          continuedFromBy: d.continuedFromBy,
          handoverAdded: d.handoverAdded,
          handoverAddedKhr: d.handoverAddedKhr,
     }))
}
