import 'server-only'

import type { Payload } from 'payload'

import {
     accountCodesOf,
     addDays,
     placeInShift,
     shiftsFor,
     type Shift,
} from '@/modules/tenancy/rules'
import type { Organization, Outlet } from '@/payload-types'
import type { Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'

import { shiftToken } from '../logic/export-sheets'
import { salesSummaryReport, type SummaryOrder } from '../logic/sales-summary'
import type { SummaryFilters } from '../logic/summary-filters'
import { categoriesOf } from './categories'
import { dishOf } from './dish'

type User = { id: number; collection: 'users' } & object

/** Every branch of the restaurant, with what the report needs (shift options, business days) */
export async function branchesOf(payload: Payload, user: User, organization: Organization) {
     const { docs } = await payload.find({
          collection: 'outlets',
          where: { tenant: { equals: organization.id } },
          sort: 'createdAt',
          select: { name: true, vatTin: true, shiftMode: true, shifts: true },
          depth: 0,
          pagination: false,
          user,
          overrideAccess: false,
     })
     return docs
}
export type Branch = Awaited<ReturnType<typeof branchesOf>>[number]

/** A branch in the report, with the shifts it works with now */
export type SummaryOutlet = { id: number; name: string; vatTin: string; shifts: Shift[] }

/** Today's business day at a branch (its first shift starts the day) */
export function businessDayOf(
     organization: Pick<Organization, 'shifts'>,
     outlet: Pick<Outlet, 'shiftMode' | 'shifts'>,
     now = Date.now(),
): string {
     return placeInShift(now, shiftsFor(organization, outlet)).businessDay
}

/**
 * The Sales summary for the chosen business days: this branch or every branch, all orders
 * (cancelled included, for the cancelled column and the order list), each in the business day and
 * shift it was stamped with when placed — or, for orders older than shifts, worked out from the
 * branch's shifts now. Read as the signed-in owner / admin (access rules apply).
 */
export async function loadSalesSummary({
     payload,
     user,
     organization,
     outlet,
     branches,
     filters,
     locale,
}: {
     payload: Payload
     user: User
     organization: Organization
     outlet: Outlet
     /** Every branch (branchesOf) */
     branches: readonly Branch[]
     filters: SummaryFilters
     locale: Locale
}) {
     const read = { depth: 0, pagination: false, user, overrideAccess: false } as const
     const outletDocs = filters.scope === 'all' ? branches : [outlet]
     const outlets: SummaryOutlet[] = outletDocs.map((o) => ({
          id: o.id,
          name: o.name,
          vatTin: o.vatTin ?? '',
          shifts: shiftsFor(organization, o),
     }))
     const outletOf = new Map(outlets.map((o) => [o.id, o]))

     // Wide enough for any branch's business days (a day can start late and run past midnight);
     // each order is then kept by its own business day
     const { docs } = await payload.find({
          collection: 'orders',
          where: {
               outlet: { in: outlets.map((o) => o.id) },
               placedAt: {
                    greater_than_equal: new Date(`${filters.from}T00:00:00+07:00`).toISOString(),
                    less_than: new Date(`${addDays(filters.to, 2)}T00:00:00+07:00`).toISOString(),
               },
          },
          sort: 'placedAt',
          select: {
               number: true,
               outlet: true,
               table: true,
               type: true,
               status: true,
               subtotal: true,
               serviceCharge: true,
               vat: true,
               total: true,
               placedAt: true,
               items: true,
               activity: true,
               businessDay: true,
               shift: true,
          },
          ...read,
     })

     const [tables, categoryOf] = await Promise.all([
          payload.find({
               collection: 'tables',
               where: { id: { in: [...new Set(docs.flatMap((o) => relationId(o.table) ?? []))] } },
               select: { label: true },
               ...read,
          }),
          categoriesOf(
               payload,
               user,
               docs.flatMap((o) => (o.items ?? []).flatMap((i) => relationId(i.product) ?? [])),
               locale,
          ),
     ])
     const labelOf = new Map(tables.docs.map((t) => [t.id, t.label]))

     /** The shifts the period's orders were filed in — before the shift filter, so a filter never
      *  hides an old shift's option */
     const filedIn = new Set<string>()
     const orders: SummaryOrder[] = docs.flatMap((o) => {
          const branch = outletOf.get(relationId(o.outlet) ?? 0)
          if (!branch) return []
          const placedAt = new Date(o.placedAt).getTime()
          const placed = o.businessDay
               ? {
                      businessDay: o.businessDay,
                      shift: o.shift?.key ? { key: o.shift.key, name: o.shift.name ?? '' } : null,
                 }
               : placeInShift(placedAt, branch.shifts)
          if (placed.businessDay < filters.from || placed.businessDay > filters.to) return []
          filedIn.add(shiftToken(placed.shift))
          if (filters.shifts && !filters.shifts.includes(shiftToken(placed.shift))) return []
          const position = placed.shift
               ? branch.shifts.findIndex((s) => s.key === placed.shift?.key)
               : -1
          const served = [...(o.activity ?? [])].reverse().find((a) => a.status === 'served')
          return [
               {
                    id: o.id,
                    number: o.number,
                    outlet: { id: branch.id, name: branch.name },
                    placedAt,
                    businessDay: placed.businessDay,
                    shift: placed.shift && {
                         ...placed.shift,
                         // A shift renamed or removed since: after the current ones
                         position: position === -1 ? branch.shifts.length : position,
                    },
                    table: labelOf.get(relationId(o.table) ?? 0) ?? '',
                    takeaway: o.type === 'takeaway' || relationId(o.table) == null,
                    eatIn: o.type === 'dine_in' && relationId(o.table) == null,
                    status: o.status,
                    subtotal: o.subtotal,
                    serviceCharge: o.serviceCharge,
                    vat: o.vat,
                    total: o.total,
                    servedBy: served?.by ?? null,
                    lines: (o.items ?? []).map((item, index) => {
                         const dish = dishOf(item, o.id, index, locale)
                         return {
                              key: dish.key,
                              name: dish.name,
                              category: dish.productId
                                   ? (categoryOf.get(dish.productId) ?? null)
                                   : null,
                              quantity: item.quantity,
                              revenue: item.lineTotal,
                         }
                    }),
               },
          ]
     })

     // The shifts to filter by: every branch's now (the export can switch to all branches), the
     // ones the period's orders were filed in (renamed or removed since), then "outside shifts"
     const shiftOptions = [
          ...new Set([
               ...branches.flatMap((b) => shiftsFor(organization, b).map((s) => shiftToken(s))),
               ...filedIn,
          ]),
     ]
          .filter((token) => token !== 'outside')
          .concat('outside')

     return {
          filters,
          outlets,
          shiftOptions,
          report: salesSummaryReport(orders, accountCodesOf(organization.accounts)),
     }
}
export type SalesSummaryData = Awaited<ReturnType<typeof loadSalesSummary>>
