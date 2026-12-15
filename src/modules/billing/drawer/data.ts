import 'server-only'

import type { OrgContext } from '@/modules/tenancy'
import type { CashDrawer } from '@/payload-types'
import type { CashCurrency, MovementKind } from '../collections/cash-movements/constants'
import type { DrawerTotals } from '../logic/drawer'
import { businessDayStart, shiftsFor } from '@/modules/tenancy/rules'

import {
     findCarryOver,
     findOpenDrawer,
     findOpenDrawers,
     holderOf,
     loadDrawerActivity,
} from '../server/drawer'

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

type Cash = { usd: number; khr: number }

/** The cash the last shift left in the drawer, for "Open drawer" to start from (null: none) */
export type CarryOver = { id: number; by: string; closedAt: string; left: Cash }

export async function loadCarryOver({
     payload,
     user,
     organization,
     outlet,
}: Reader): Promise<CarryOver | null> {
     const last = await findCarryOver(
          payload,
          { organizationId: organization.id, outletId: outlet.id },
          { user, overrideAccess: false },
     )
     if (!last) return null
     return {
          id: last.id,
          // Who counted it last (the one who closed it)
          by: last.closedBy ?? last.openedBy,
          closedAt: last.closedAt ?? last.openedAt,
          left: { usd: last.leftUsd ?? 0, khr: last.leftKhr ?? 0 },
     }
}

/** When the branch's business day running now started (a drawer opened before is "stale") */
export const dayStartOf = ({ organization, outlet }: Pick<Reader, 'organization' | 'outlet'>) =>
     businessDayStart(Date.now(), shiftsFor(organization, outlet))

/** One drawer of today, for the owner's close-out (open: its totals so far) */
export type TodayDrawer = {
     id: number
     by: string
     openedAt: string
     closedAt: string | null
     open: boolean
     /** Opened before today's business day and still open */
     stale: boolean
     float: Cash
     cashSales: Cash
     expected: Cash
     counted: Cash | null
     difference: Cash | null
     left: Cash | null
     taken: Cash | null
     /** Its cash went on in another drawer (a handover, or the next shift started from it) */
     carried: boolean
}

export type TodayDrawers = {
     rows: TodayDrawer[]
     totals: { cashSales: Cash; overShort: Cash; taken: Cash; inDrawers: Cash }
}

const sum = (cash: Cash[]): Cash =>
     cash.reduce((a, b) => ({ usd: Math.round((a.usd + b.usd) * 100) / 100, khr: a.khr + b.khr }), {
          usd: 0,
          khr: 0,
     })

/**
 * The owner's close-out (decided 2026-12-15): every drawer of the branch today — opened or closed
 * in today's business day, or still open from before — with the cash sold, counted, over / short,
 * left for the next shift and taken out, and the totals of all cashiers.
 */
export async function loadTodaysDrawers(reader: Reader): Promise<TodayDrawers> {
     const { payload, user, organization, outlet } = reader
     const start = dayStartOf(reader)
     const since = new Date(start).toISOString()
     const scope = { organizationId: organization.id, outletId: outlet.id }
     const readAs = { user, overrideAccess: false } as const
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               tenant: { equals: organization.id },
               outlet: { equals: outlet.id },
               or: [
                    { status: { equals: 'open' } },
                    { openedAt: { greater_than_equal: since } },
                    { closedAt: { greater_than_equal: since } },
               ],
          },
          sort: 'openedAt',
          pagination: false,
          depth: 0,
          ...readAs,
     })
     const continued = new Set(
          docs.flatMap((d) =>
               typeof d.continuedFrom === 'number'
                    ? [d.continuedFrom]
                    : d.continuedFrom
                      ? [d.continuedFrom.id]
                      : [],
          ),
     )
     const rows = await Promise.all(
          docs.map(async (d): Promise<TodayDrawer> => {
               const open = d.status === 'open'
               const live = open
                    ? (await loadDrawerActivity(payload, scope, d, readAs)).totals
                    : null
               const counted = open
                    ? null
                    : { usd: d.countedUsd ?? d.counted ?? 0, khr: d.countedKhr ?? 0 }
               // Closed before the next shift could start from it: all of it was taken out
               const left = open ? null : { usd: d.leftUsd ?? 0, khr: d.leftKhr ?? 0 }
               return {
                    id: d.id,
                    by: d.openedBy,
                    openedAt: d.openedAt,
                    closedAt: d.closedAt ?? null,
                    open,
                    stale: open && Date.parse(d.openedAt) < start,
                    float: { usd: d.float, khr: d.floatKhr ?? 0 },
                    cashSales: live
                         ? { usd: live.cashSales, khr: live.khr.cashSales }
                         : { usd: d.cashSales ?? 0, khr: d.cashSalesKhr ?? 0 },
                    expected: live
                         ? { usd: live.expected, khr: live.khr.expected }
                         : { usd: d.expected ?? 0, khr: d.expectedKhr ?? 0 },
                    counted,
                    difference: open ? null : { usd: d.difference ?? 0, khr: d.differenceKhr ?? 0 },
                    left,
                    taken:
                         counted && left
                              ? {
                                     usd: Math.max(
                                          0,
                                          Math.round((counted.usd - left.usd) * 100) / 100,
                                     ),
                                     khr: Math.max(0, counted.khr - left.khr),
                                }
                              : null,
                    carried: continued.has(d.id) || !!d.handedTo,
               }
          }),
     )
     return {
          rows,
          totals: {
               cashSales: sum(rows.map((r) => r.cashSales)),
               overShort: sum(rows.flatMap((r) => (r.difference ? [r.difference] : []))),
               taken: sum(rows.flatMap((r) => (r.taken ? [r.taken] : []))),
               inDrawers: sum(
                    rows.flatMap((r) =>
                         r.open ? [r.expected] : r.left && !r.carried ? [r.left] : [],
                    ),
               ),
          },
     }
}
