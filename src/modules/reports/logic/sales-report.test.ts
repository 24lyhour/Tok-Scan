import { describe, expect, it } from 'vitest'

import type { OrderStatus } from '@/modules/ordering/rules'

import {
     peakHours,
     choiceOf,
     periodsOf,
     rangeOf,
     restaurantHour,
     salesByCategory,
     salesOverTime,
     salesReport,
     salesSummary,
     topProducts,
     type ReportLine,
     type ReportOrder,
} from './sales-report'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
/** Wed 2 Dec 2026, midnight in Phnom Penh (= 1 Dec 17:00 UTC) */
const TODAY = Date.parse('2026-12-02T00:00:00+07:00')

const line = (key: string, quantity: number, revenue: number, category = 'khmer'): ReportLine => ({
     key,
     name: key,
     category: category ? { key: category, name: category } : null,
     quantity,
     revenue,
})
/** An order of `lines`: 5% service, 10% VAT, as the guest menu charges */
const order = (
     status: OrderStatus,
     placedAt: number,
     lines: ReportLine[] = [line('amok', 1, 10)],
): ReportOrder => {
     const subtotal = lines.reduce((s, l) => s + l.revenue, 0)
     const serviceCharge = subtotal * 0.05
     const vat = (subtotal + serviceCharge) * 0.1
     return {
          status,
          subtotal,
          serviceCharge,
          vat,
          total: subtotal + serviceCharge + vat,
          placedAt,
          lines,
     }
}

describe('rangeOf', () => {
     it('accepts the four ranges, anything else is the last 7 days', () => {
          expect(rangeOf('30d')).toBe('30d')
          expect(rangeOf('today')).toBe('today')
          expect(rangeOf('year')).toBe('7d')
          expect(rangeOf(undefined)).toBe('7d')
     })
})

describe('choiceOf', () => {
     it('reads custom days (made safe), else a preset', () => {
          expect(
               choiceOf({ range: 'custom', from: '2026-11-30', to: '2026-11-01' }, TODAY),
          ).toEqual({ range: 'custom', from: '2026-11-01', to: '2026-11-30' })
          // Nothing after today
          expect(
               choiceOf({ range: 'custom', from: '2026-12-01', to: '2027-01-09' }, TODAY),
          ).toEqual({ range: 'custom', from: '2026-12-01', to: '2026-12-02' })
          expect(choiceOf({ range: 'custom' }, TODAY)).toEqual({
               range: 'custom',
               from: '2026-12-02',
               to: '2026-12-02',
          })
          expect(choiceOf({ range: '30d', from: '2026-11-01' }, TODAY)).toEqual({ range: '30d' })
     })
})

describe('periodsOf', () => {
     it('last 7 days = 6 full days + today so far; the 7 days before, to the same time', () => {
          const now = TODAY + 14 * HOUR
          const p = periodsOf({ range: '7d' }, now, TODAY)
          expect(p.current).toEqual({ from: TODAY - 6 * DAY, to: now })
          expect(p.previous).toEqual({ from: TODAY - 13 * DAY, to: now - 7 * DAY })
     })

     it('custom days: midnight to midnight, compared with as many days just before', () => {
          const p = periodsOf(
               { range: 'custom', from: '2026-11-01', to: '2026-11-30' },
               TODAY,
               TODAY,
          )
          const nov1 = Date.parse('2026-11-01T00:00:00+07:00')
          expect(p.days).toBe(30)
          expect(p.hourly).toBe(false)
          expect(p.current).toEqual({ from: nov1, to: TODAY - DAY })
          expect(p.previous).toEqual({ from: nov1 - 30 * DAY, to: nov1 })
     })

     it('custom days that end today stop at now; one custom day is shown by hour', () => {
          const now = TODAY + 9 * HOUR
          const p = periodsOf({ range: 'custom', from: '2026-12-02', to: '2026-12-02' }, now, TODAY)
          expect(p.current).toEqual({ from: TODAY, to: now })
          expect(p.hourly).toBe(true)
     })

     it('today compares with yesterday up to now', () => {
          const now = TODAY + 9 * HOUR
          expect(periodsOf({ range: 'today' }, now, TODAY).previous).toEqual({
               from: TODAY - DAY,
               to: now - DAY,
          })
     })
})

describe('salesSummary', () => {
     it('follows gross → net → + service + VAT = total, sold orders only', () => {
          const s = salesSummary([
               order('served', TODAY, [line('amok', 2, 20)]),
               order('completed', TODAY, [line('coffee', 1, 10)]),
               order('cancelled', TODAY, [line('amok', 5, 32.5)]),
               order('preparing', TODAY, [line('amok', 1, 6.5)]),
          ])
          expect(s).toEqual({
               gross: 30,
               discounts: 0,
               refunds: 0,
               net: 30,
               serviceCharge: 1.5,
               vat: 3.15,
               total: 34.65,
               orders: 2,
               avgOrderValue: 15,
               itemsSold: 3,
          })
     })

     it('has no average without orders', () => {
          expect(salesSummary([]).avgOrderValue).toBeNull()
     })
})

describe('restaurantHour', () => {
     it('is the hour in Phnom Penh, not UTC', () => {
          expect(restaurantHour(TODAY)).toBe(0)
          expect(restaurantHour(Date.parse('2026-12-02T12:30:00Z'))).toBe(19)
     })
})

describe('salesOverTime', () => {
     it('one bar per day, the busiest is the peak', () => {
          const period = { from: TODAY - 2 * DAY, to: TODAY + 10 * HOUR }
          const t = salesOverTime(
               [
                    order('served', TODAY - 2 * DAY + HOUR, [line('a', 1, 5)]),
                    order('served', TODAY - DAY + HOUR, [line('a', 1, 20)]),
                    order('served', TODAY + HOUR, [line('a', 1, 7)]),
                    order('cancelled', TODAY + HOUR, [line('a', 1, 99)]),
               ],
               false,
               period,
          )
          expect(t.unit).toBe('day')
          expect(t.buckets.map((b) => [b.net, b.orders])).toEqual([
               [5, 1],
               [20, 1],
               [7, 1],
          ])
          expect(t.peak).toBe(1)
     })

     it('today: one bar per hour up to now; no peak without sales', () => {
          const t = salesOverTime([], true, { from: TODAY, to: TODAY + 3 * HOUR + 5 * 60_000 })
          expect(t.unit).toBe('hour')
          expect(t.buckets).toHaveLength(4)
          expect(t.peak).toBeNull()
     })
})

describe('topProducts', () => {
     it('ranks by units sold, then revenue; sums across orders', () => {
          const rows = topProducts([
               order('served', TODAY, [line('amok', 2, 13), line('coffee', 3, 6)]),
               order('served', TODAY, [line('lok-lak', 3, 21), line('amok', 1, 6.5)]),
               order('cancelled', TODAY, [line('kuy-teav', 9, 36)]),
          ])
          // All three sold 3: the one that brought in most first
          expect(rows.map((r) => [r.key, r.quantity, r.revenue])).toEqual([
               ['lok-lak', 3, 21],
               ['amok', 3, 19.5],
               ['coffee', 3, 6],
          ])
     })
})

describe('salesByCategory', () => {
     it('sums per category with its share; dishes gone from the menu are "other"', () => {
          const rows = salesByCategory([
               order('served', TODAY, [
                    line('amok', 1, 15, 'khmer'),
                    line('coffee', 1, 5, 'drinks'),
                    line('old', 1, 5, ''),
               ]),
          ])
          expect(rows.map((r) => [r.key, r.revenue, r.share])).toEqual([
               ['khmer', 15, 60],
               ['drinks', 5, 20],
               ['other', 5, 20],
          ])
     })
})

describe('peakHours', () => {
     it('averages orders per hour of day over the days; covers 10–21 and any busy hour', () => {
          const at = (h: number, day = 0) => order('served', TODAY - day * DAY + h * HOUR)
          const rows = peakHours([at(19), at(19, 1), at(8), at(12, 1)], 2)
          expect(rows[0]).toEqual({ hour: 8, avgOrders: 0.5 })
          expect(rows.at(-1)?.hour).toBe(21)
          expect(rows.find((r) => r.hour === 19)?.avgOrders).toBe(1)
     })
})

describe('salesReport', () => {
     it('compares every number with the period before', () => {
          const now = TODAY + 12 * HOUR
          const r = salesReport({
               choice: { range: 'today' },
               now,
               startOfToday: TODAY,
               current: [order('served', TODAY + HOUR, [line('a', 2, 30)])],
               previous: [order('served', TODAY - DAY + HOUR, [line('a', 1, 20)])],
          })
          expect(r.change.net).toBe(50)
          expect(r.change.orders).toBe(0)
          expect(r.change.itemsSold).toBe(100)
          expect(r.change.avgOrderValue).toBe(50)
          expect(r.peakHours).toEqual([])
     })
})
