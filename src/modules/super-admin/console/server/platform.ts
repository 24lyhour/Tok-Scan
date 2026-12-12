import 'server-only'

import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload, Where } from 'payload'

import { addDays } from '@/modules/tenancy/rules'
import { dayAtRestaurant, RESTAURANT_TIME_ZONE, startOfRestaurantDay } from '@/shared/lib/time'

import { GMV_DAYS, type GmvRow, lastDays, percentChange, summarizeGmv } from '../logic/overview'

const DAY = 24 * 60 * 60 * 1000
/** Whole days since a date (null when there is none) */
export const daysSince = (value?: string | null) =>
     value ? Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / DAY)) : null

/**
 * GMV: money paid on every restaurant's bills, refunds taken off, per restaurant and day (Phnom
 * Penh), `fromDay`–`toDay` inclusive. Summed IN the database: one row per restaurant per day,
 * however many bills. Super-admin only (reads every tenant).
 */
export async function loadGmvRows(
     payload: Payload,
     fromDay: string,
     toDay: string,
): Promise<GmvRow[]> {
     const db = (payload.db as unknown as PostgresAdapter).drizzle
     const from = startOfRestaurantDay(fromDay).toISOString()
     const to = startOfRestaurantDay(addDays(toDay, 1)).toISOString()
     const result = await db.execute(sql`
          SELECT tenant_id AS org,
               to_char(paid_at AT TIME ZONE ${RESTAURANT_TIME_ZONE}, 'YYYY-MM-DD') AS day,
               SUM(paid - COALESCE(refunded, 0)) AS gmv,
               COUNT(*)::int AS bills
          FROM invoices
          WHERE tenant_id IS NOT NULL
               AND status IN ('paid', 'partial', 'refunded')
               AND paid_at >= ${from}::timestamptz
               AND paid_at < ${to}::timestamptz
          GROUP BY 1, 2
     `)
     return (result.rows as { org: number; day: string; gmv: string; bills: number }[]).map(
          (r) => ({ org: Number(r.org), day: r.day, gmv: Number(r.gmv), bills: Number(r.bills) }),
     )
}

/**
 * The five numbers on top of every console list page (guide p.27): active restaurants (and new
 * this month), outlets live, GMV of the last 30 days against the 30 before, and approvals waiting.
 * `gmv` also gives each restaurant's 30-day GMV (the lists' GMV column).
 */
export async function loadPlatformKpis(payload: Payload) {
     const count = async (collection: 'organizations' | 'outlets', where?: Where) =>
          (await payload.count({ collection, where, overrideAccess: true })).totalDocs
     const today = dayAtRestaurant()
     const monthStart = startOfRestaurantDay(`${today.slice(0, 7)}-01`).toISOString()
     const days = lastDays(today, GMV_DAYS * 2)

     const [active, activeThisMonth, outletsLive, pending, oldestPending, rows] = await Promise.all(
          [
               count('organizations', { status: { equals: 'active' } }),
               count('organizations', {
                    and: [
                         { status: { equals: 'active' } },
                         { createdAt: { greater_than_equal: monthStart } },
                    ],
               }),
               count('outlets', { 'tenant.status': { equals: 'active' } }),
               count('organizations', { status: { equals: 'pending_approval' } }),
               payload.find({
                    collection: 'organizations',
                    where: { status: { equals: 'pending_approval' } },
                    sort: 'createdAt',
                    limit: 1,
                    depth: 0,
                    select: { createdAt: true },
                    overrideAccess: true,
               }),
               loadGmvRows(payload, days[0]!, today),
          ],
     )
     const gmv = summarizeGmv(rows, days.slice(GMV_DAYS))
     const before = summarizeGmv(rows, days.slice(0, GMV_DAYS))

     return {
          kpis: {
               active,
               activeThisMonth,
               outletsLive,
               pending,
               oldestPendingDays: daysSince(oldestPending.docs[0]?.createdAt),
               gmv: gmv.total,
               gmvChange: percentChange(gmv.total, before.total),
          },
          gmv,
     }
}

export type PlatformKpis = Awaited<ReturnType<typeof loadPlatformKpis>>['kpis']
