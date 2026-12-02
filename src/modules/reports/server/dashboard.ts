import 'server-only'

import type { Payload } from 'payload'

import {
     isStaleVisit,
     lastActivity,
     startOfRestaurantDay,
     tableStatusOf,
     type OrderStatus,
} from '@/modules/ordering/rules'
import type { TableStatus } from '@/modules/tables/rules'
import type { Order } from '@/payload-types'
import type { Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'

import { salesMetrics, type SaleOrder, type SalesMetrics } from '../logic/sales-metrics'
import { dishOf } from './dish'

const DAY_MS = 24 * 60 * 60 * 1000

/** Orders still waiting, cooking or ready to serve */
const OPEN: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready']

export type DashboardData = {
     sales: SalesMetrics
     /** Live status of each table with a visit going on (the rest are available) */
     tableStatus: Record<number, TableStatus>
}

function toSaleOrder(
     o: Pick<Order, 'id' | 'status' | 'total' | 'items'>,
     locale: Locale,
): SaleOrder {
     return {
          status: o.status,
          total: o.total,
          items: (o.items ?? []).map((item, index) => {
               const { key, name } = dishOf(item, o.id, index, locale)
               return { key, name, quantity: item.quantity }
          }),
     }
}

/**
 * The owner dashboard's numbers for one branch (guide p.8): today's sales vs the same time
 * yesterday, orders still to serve, best sellers, and each table's live status. Read as the
 * signed-in owner (access rules apply), never with overrideAccess.
 */
export async function loadDashboard(
     payload: Payload,
     user: { id: number; collection: 'users' } & object,
     outletId: number,
     locale: Locale,
): Promise<DashboardData> {
     const now = Date.now()
     const today = startOfRestaurantDay(new Date(now)).getTime()
     const read = { depth: 0, pagination: false, user, overrideAccess: false } as const
     const iso = (ms: number) => new Date(ms).toISOString()

     const [todays, yesterdays, open, sessions] = await Promise.all([
          payload.find({
               collection: 'orders',
               where: {
                    outlet: { equals: outletId },
                    placedAt: { greater_than_equal: iso(today) },
               },
               select: { status: true, total: true, items: true },
               ...read,
          }),
          // Yesterday up to this time of day: a fair comparison in the morning too
          payload.find({
               collection: 'orders',
               where: {
                    outlet: { equals: outletId },
                    placedAt: {
                         greater_than_equal: iso(today - DAY_MS),
                         less_than: iso(now - DAY_MS),
                    },
               },
               select: { status: true, total: true },
               ...read,
          }),
          payload.find({
               collection: 'orders',
               where: { outlet: { equals: outletId }, status: { in: OPEN } },
               select: { status: true, placedAt: true },
               ...read,
          }),
          payload.find({
               collection: 'table-sessions',
               where: { outlet: { equals: outletId }, status: { not_equals: 'closed' } },
               // Newest first: a table's first one is its current visit (as on the Orders page)
               sort: '-startedAt',
               select: { table: true, status: true, startedAt: true },
               ...read,
          }),
     ])

     // Every order of the open visits (any status): what each visit is doing, and when it last did
     const visitOrders = sessions.docs.length
          ? (
                 await payload.find({
                      collection: 'orders',
                      where: {
                           outlet: { equals: outletId },
                           session: { in: sessions.docs.map((s) => s.id) },
                      },
                      select: { status: true, updatedAt: true, session: true },
                      ...read,
                 })
            ).docs
          : []

     const tableStatus: Record<number, TableStatus> = {}
     for (const session of sessions.docs) {
          const tableId = relationId(session.table)
          if (!tableId || tableId in tableStatus) continue
          const orders = visitOrders.filter((o) => relationId(o.session) === session.id)
          const statuses = orders.map((o) => o.status)
          // Abandoned (guests left, nobody pressed Close table): the table is free again,
          // as the guest pages already treat it (ordering/server/visits → findCurrentVisit)
          const abandoned = isStaleVisit(
               {
                    status: session.status,
                    statuses,
                    lastActivityAt: lastActivity(
                         session.startedAt,
                         orders.map((o) => o.updatedAt),
                    ),
               },
               now,
          )
          if (!abandoned) tableStatus[tableId] = tableStatusOf(session, statuses)
     }

     return {
          sales: salesMetrics({
               today: todays.docs.map((o) => toSaleOrder(o, locale)),
               yesterday: yesterdays.docs.map((o) => toSaleOrder({ ...o, items: [] }, locale)),
               open: open.docs.map((o) => ({
                    status: o.status,
                    waitMinutes: Math.max(
                         0,
                         Math.floor((now - new Date(o.placedAt).getTime()) / 60_000),
                    ),
               })),
          }),
          tableStatus,
     }
}
