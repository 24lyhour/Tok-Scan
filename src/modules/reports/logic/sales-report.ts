/**
 * The Sales Reports page (guide p.16), pure. A sales summary in the usual order:
 *
 *   1. Valid orders only: served or completed, in the chosen period (cancelled, still waiting or
 *      cooking ones are left out). With Billing & Payments (Module 3) this becomes "paid".
 *   2. Gross sales      = the dishes sold (quantity × price, choices included), before tax
 *   3. − Discounts − Refunds (none yet: they arrive with Module 3)
 *   4. = Net sales
 *   5. + Service charge + VAT = Total collected
 *   6. Orders, avg. order value (net ÷ orders), items sold; per dish, per category, per day/hour
 *
 * Every number is compared with the period just before, up to the same time of day.
 */
import type { OrderStatus } from '@/modules/ordering/rules'

import { daysBetween, parseDayRange, type DayRange } from './day-range'
import { percentChange } from './sales-metrics'

export const REPORT_RANGES = ['today', '7d', '30d', '90d'] as const
export type ReportRange = (typeof REPORT_RANGES)[number]
export const DEFAULT_RANGE: ReportRange = '7d'

const DAYS: Record<ReportRange, number> = { today: 1, '7d': 7, '30d': 30, '90d': 90 }
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
/** Phnom Penh is UTC+7 all year (no daylight saving) — as ordering's startOfRestaurantDay */
const RESTAURANT_OFFSET_MS = 7 * HOUR_MS

/** Orders that count as sold */
export const SOLD_STATUSES: readonly OrderStatus[] = ['served', 'completed']

export const rangeOf = (value: unknown): ReportRange =>
     REPORT_RANGES.includes(value as ReportRange) ? (value as ReportRange) : DEFAULT_RANGE

/** A preset period, or the days the owner picked (?range=custom&from=…&to=…) */
export type ReportChoice = { range: ReportRange } | ({ range: 'custom' } & DayRange)

/** "YYYY-MM-DD" of a restaurant midnight */
export const dayOf = (startOfDay: number) =>
     new Date(startOfDay + RESTAURANT_OFFSET_MS).toISOString().slice(0, 10)

/** The choice from the address: custom days when asked for (made safe), else a preset */
export function choiceOf(
     params: { range?: unknown; from?: unknown; to?: unknown },
     startOfToday: number,
): ReportChoice {
     if (params.range !== 'custom') return { range: rangeOf(params.range) }
     return { range: 'custom', ...parseDayRange(params.from, params.to, dayOf(startOfToday)) }
}

export type Period = { from: number; to: number }

/**
 * The chosen period and the one before it, of the same length. A preset runs from the start of
 * its first day to now and is compared up to the same time of day: fair at any hour. Custom days
 * run midnight to midnight (up to now when they include today). One day is shown hour by hour.
 */
export function periodsOf(choice: ReportChoice, now: number, startOfToday: number) {
     const custom = choice.range === 'custom'
     const days = custom ? daysBetween(choice.from, choice.to) : DAYS[choice.range]
     const span = days * DAY_MS
     const from = custom
          ? Date.parse(`${choice.from}T00:00:00Z`) - RESTAURANT_OFFSET_MS
          : startOfToday - (days - 1) * DAY_MS
     const to = custom ? Math.min(from + span, now) : now
     return {
          days,
          hourly: days === 1,
          current: { from, to },
          previous: { from: from - span, to: to - span },
     }
}

/** One dish line. `key` groups the same dish; `category` is null when it's gone from the menu */
export type ReportLine = {
     key: string
     name: string
     category: { key: string; name: string } | null
     quantity: number
     revenue: number
}
export type ReportOrder = {
     status: OrderStatus
     subtotal: number
     serviceCharge: number
     vat: number
     total: number
     /** ms */
     placedAt: number
     lines: readonly ReportLine[]
}

const cents = (amount: number) => Math.round(amount * 100) / 100
const sum = <T>(items: readonly T[], value: (item: T) => number) =>
     items.reduce((total, item) => total + value(item), 0)

export const soldOnly = (orders: readonly ReportOrder[]) =>
     orders.filter((o) => SOLD_STATUSES.includes(o.status))

/** Steps 2–6 for a set of orders (only the sold ones count) */
export function salesSummary(orders: readonly ReportOrder[]) {
     const sold = soldOnly(orders)
     const gross = cents(sum(sold, (o) => o.subtotal))
     const discounts = 0
     const refunds = 0
     const net = cents(gross - discounts - refunds)
     const serviceCharge = cents(sum(sold, (o) => o.serviceCharge))
     const vat = cents(sum(sold, (o) => o.vat))
     return {
          gross,
          discounts,
          refunds,
          net,
          serviceCharge,
          vat,
          total: cents(net + serviceCharge + vat),
          orders: sold.length,
          avgOrderValue: sold.length ? cents(net / sold.length) : null,
          itemsSold: sum(sold, (o) => sum(o.lines, (l) => l.quantity)),
     }
}
export type SalesSummary = ReturnType<typeof salesSummary>

/** The hour of day (0–23) at the restaurant */
export const restaurantHour = (ms: number) =>
     Math.floor(((((ms + RESTAURANT_OFFSET_MS) % DAY_MS) + DAY_MS) % DAY_MS) / HOUR_MS)

export type Bucket = { start: number; net: number; orders: number }

/**
 * Net sales and orders per day of the period — or per hour, for a single day (up to now). The
 * busiest one is `peak` (null when nothing was sold).
 */
export function salesOverTime(
     orders: readonly ReportOrder[],
     hourly: boolean,
     period: Period,
): { unit: 'day' | 'hour'; buckets: Bucket[]; peak: number | null } {
     const unit = hourly ? 'hour' : 'day'
     const size = unit === 'hour' ? HOUR_MS : DAY_MS
     const count = Math.max(1, Math.ceil((period.to - period.from) / size))
     const buckets: Bucket[] = Array.from({ length: count }, (_, i) => ({
          start: period.from + i * size,
          net: 0,
          orders: 0,
     }))
     for (const o of soldOnly(orders)) {
          const bucket = buckets[Math.floor((o.placedAt - period.from) / size)]
          if (!bucket) continue
          bucket.net = cents(bucket.net + o.subtotal)
          bucket.orders += 1
     }
     const best = Math.max(...buckets.map((b) => b.net))
     return { unit, buckets, peak: best > 0 ? buckets.findIndex((b) => b.net === best) : null }
}

export type ProductRow = { key: string; name: string; quantity: number; revenue: number }

/** Units sold per dish (sorted by quantity, then revenue), with what each brought in */
export function topProducts(orders: readonly ReportOrder[], limit = 10): ProductRow[] {
     const rows = new Map<string, ProductRow>()
     for (const line of soldOnly(orders).flatMap((o) => o.lines)) {
          const row = rows.get(line.key) ?? {
               key: line.key,
               name: line.name,
               quantity: 0,
               revenue: 0,
          }
          row.quantity += line.quantity
          row.revenue = cents(row.revenue + line.revenue)
          rows.set(line.key, row)
     }
     return [...rows.values()]
          .sort(
               (a, b) =>
                    b.quantity - a.quantity ||
                    b.revenue - a.revenue ||
                    a.name.localeCompare(b.name),
          )
          .slice(0, limit)
}

/** `key` 'other' = dishes no longer on the menu */
export type CategoryRow = { key: string; name: string; revenue: number; share: number }

/** Sales per category, biggest first, with each one's share of gross sales (%) */
export function salesByCategory(orders: readonly ReportOrder[]): CategoryRow[] {
     const rows = new Map<string, { key: string; name: string; revenue: number }>()
     for (const line of soldOnly(orders).flatMap((o) => o.lines)) {
          const { key, name } = line.category ?? { key: 'other', name: '' }
          const row = rows.get(key) ?? { key, name, revenue: 0 }
          row.revenue = cents(row.revenue + line.revenue)
          rows.set(key, row)
     }
     const total = sum([...rows.values()], (r) => r.revenue)
     return (
          [...rows.values()]
               // Biggest first; dishes gone from the menu always last
               .sort(
                    (a, b) =>
                         Number(a.key === 'other') - Number(b.key === 'other') ||
                         b.revenue - a.revenue ||
                         a.name.localeCompare(b.name),
               )
               .map((r) => ({ ...r, share: total ? Math.round((r.revenue / total) * 100) : 0 }))
     )
}

/**
 * Average orders per hour of day over the period (guide: "Avg orders / hour"), for the usual
 * opening hours 10–21, widened to any hour that had orders.
 */
export function peakHours(
     orders: readonly ReportOrder[],
     days: number,
): { hour: number; avgOrders: number }[] {
     const perHour = new Array<number>(24).fill(0)
     for (const o of soldOnly(orders)) perHour[restaurantHour(o.placedAt)]! += 1
     const busy = perHour.flatMap((n, hour) => (n ? [hour] : []))
     const first = Math.min(10, ...busy)
     const last = Math.max(21, ...busy)
     return perHour
          .slice(first, last + 1)
          .map((n, i) => ({ hour: first + i, avgOrders: Math.round((n / days) * 10) / 10 }))
}

/** Everything the page shows, from the two periods' orders */
export function salesReport({
     choice,
     now,
     startOfToday,
     current,
     previous,
}: {
     choice: ReportChoice
     now: number
     startOfToday: number
     current: readonly ReportOrder[]
     previous: readonly ReportOrder[]
}) {
     const periods = periodsOf(choice, now, startOfToday)
     const summary = salesSummary(current)
     const before = salesSummary(previous)
     const change = (key: 'gross' | 'net' | 'total' | 'orders' | 'itemsSold') =>
          percentChange(summary[key], before[key])
     return {
          choice,
          days: periods.days,
          period: periods.current,
          summary,
          change: {
               gross: change('gross'),
               net: change('net'),
               total: change('total'),
               orders: change('orders'),
               itemsSold: change('itemsSold'),
               avgOrderValue:
                    summary.avgOrderValue === null || before.avgOrderValue === null
                         ? null
                         : percentChange(summary.avgOrderValue, before.avgOrderValue),
          },
          overTime: salesOverTime(current, periods.hourly, periods.current),
          products: topProducts(current),
          categories: salesByCategory(current),
          peakHours: periods.hourly ? [] : peakHours(current, periods.days),
     }
}
export type SalesReport = ReturnType<typeof salesReport>
