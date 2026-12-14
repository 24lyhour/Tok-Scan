/**
 * Console Overview: the platform's numbers, worked out from plain rows. No server code, so it is
 * unit-tested and usable anywhere.
 */
import { PLAN_TIERS, type PlanTier } from '@/modules/core'
import { addDays } from '@/modules/tenancy/rules'

/** GMV is shown for the last 30 days, compared with the 30 before */
export const GMV_DAYS = 30
/** New sign-ups: the last 8 weeks */
export const SIGNUP_WEEKS = 8
/** Trials ending within this many days are listed under "Needs attention" */
export const TRIAL_SOON_DAYS = 7
/** Auto-renews stopped after declines stay under "Needs attention" this many days */
export const AUTO_RENEW_PROBLEM_DAYS = 14
/** Rows in the Overview lists (top restaurants, needs attention) */
export const OVERVIEW_LIST = 5

/** Money paid on one restaurant's bills on one day (Phnom Penh), refunds taken off */
export type GmvRow = { org: number; day: string; gmv: number; bills: number }

const cents = (value: number) => Math.round(value * 100) / 100

/** The `count` days ending with `today`, oldest first (YYYY-MM-DD) */
export function lastDays(today: string, count: number): string[] {
     return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1))
}

/**
 * GMV rows → the total, each day of `days` (0 when nothing was paid) and each restaurant.
 * Rows outside `days` are left out.
 */
export function summarizeGmv(rows: readonly GmvRow[], days: readonly string[]) {
     const inRange = new Set(days)
     const byDay = new Map(days.map((d) => [d, 0]))
     const byOrg = new Map<number, { gmv: number; bills: number }>()
     let total = 0
     let bills = 0
     for (const row of rows) {
          if (!inRange.has(row.day)) continue
          total += row.gmv
          bills += row.bills
          byDay.set(row.day, (byDay.get(row.day) ?? 0) + row.gmv)
          const org = byOrg.get(row.org) ?? { gmv: 0, bills: 0 }
          byOrg.set(row.org, { gmv: org.gmv + row.gmv, bills: org.bills + row.bills })
     }
     return {
          total: cents(total),
          bills,
          byDay: days.map((day) => ({ day, gmv: cents(byDay.get(day) ?? 0) })),
          byOrg: new Map([...byOrg].map(([id, v]) => [id, { gmv: cents(v.gmv), bills: v.bills }])),
     }
}

/** Restaurants with the most GMV, biggest first (ties: the older one, lower id, first) */
export function topByGmv(
     byOrg: ReadonlyMap<number, { gmv: number; bills: number }>,
     limit = OVERVIEW_LIST,
) {
     return [...byOrg]
          .filter(([, v]) => v.gmv > 0)
          .sort(([a, x], [b, y]) => y.gmv - x.gmv || a - b)
          .slice(0, limit)
          .map(([org, v]) => ({ org, ...v }))
}

/** % change, one decimal (null when there is nothing to compare with) */
export function percentChange(current: number, previous: number): number | null {
     if (previous <= 0) return null
     return Math.round(((current - previous) / previous) * 1000) / 10
}

/**
 * Sign-ups per week: `weeks` buckets of 7 days, the last one ending `today` (oldest first).
 * `days` are the sign-up days (YYYY-MM-DD, Phnom Penh). Each bucket is named by its first day.
 */
export function signupsByWeek(days: readonly string[], today: string, weeks = SIGNUP_WEEKS) {
     const starts = Array.from({ length: weeks }, (_, i) => addDays(today, (i - weeks + 1) * 7 - 6))
     const counts = starts.map(() => 0)
     for (const day of days) {
          for (let i = weeks - 1; i >= 0; i--) {
               if (day >= starts[i]! && day <= addDays(starts[i]!, 6)) {
                    counts[i]!++
                    break
               }
          }
     }
     return starts.map((start, i) => ({ start, count: counts[i]! }))
}

/** How many restaurants are on each plan, in plan order (the free trial first) */
export function planMix(plans: readonly PlanTier[]): { plan: PlanTier; count: number }[] {
     return PLAN_TIERS.map((plan) => ({ plan, count: plans.filter((p) => p === plan).length }))
}
