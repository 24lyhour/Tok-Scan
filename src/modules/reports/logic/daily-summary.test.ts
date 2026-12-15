import { describe, expect, it } from 'vitest'

import { ALL_DAY, type Shift } from '@/modules/tenancy/rules'
import { interpolate } from '@/shared/i18n/format'

import {
     busiestHour,
     changeMark,
     dailySummaryMessage,
     type DailySummary,
     type DailySummaryCopy,
     type DayOrder,
     drawersCheck,
     isQuietDay,
     lastClosedDay,
     orderMix,
     percentChange,
     salesUntil,
} from './daily-summary'

const COPY: DailySummaryCopy = {
     title: 'Daily summary',
     soFar: 'so far, at {time}',
     file: 'Sales summary {day} (Excel)',
     net: 'Net sales {amount}',
     total: 'Total collected {amount}',
     orders: 'Orders {count}',
     average: 'average {amount}',
     vsLastWeek: 'vs last {weekday}',
     sales: 'Sales',
     payments: 'Payments',
     drawer: 'Cash drawer',
     ordersTitle: 'Orders',
     shifts: 'Shifts',
     bestSellers: 'Best sellers',
     quiet: 'No sales yet.',
     sentBy: 'Sent by {name}',
     auto: 'Sent automatically after the day closed',
}

const DAY: DailySummary = {
     restaurant: 'Kiri <Café>',
     outlet: 'Main',
     day: 'Tue 15 Dec 2026',
     hours: '06:00–23:00',
     soFar: null,
     sentBy: null,
     net: '$1,199.80',
     netChange: 8,
     total: '$1,284.50',
     riel: '៛5,266,000',
     orders: 46,
     average: '$26.08',
     averageChange: -3,
     weekday: 'Tue',
     cashAlert: 'Cash short −$3.50',
     sales: [
          { label: 'Gross sales', value: '$1,250.00' },
          { label: 'Discounts (5)', value: '−$38.20' },
          { label: 'Refunds (1)', value: '−$12.00' },
          { label: 'Net sales', value: '$1,199.80' },
          { label: 'VAT', value: '$84.70' },
          { label: 'Total collected', value: '$1,284.50' },
     ],
     payments: [
          { label: 'KHQR (25)', value: '$702.00' },
          { label: 'Cash (18)', value: '$498.50' },
     ],
     drawer: 'Expected $598.50 · Counted $595.00 · Short −$3.50',
     drawerOpen: null,
     orderMix: 'Dine-in 30 · Takeaway 16 · Cancelled 2 ($18.00)',
     busiest: 'Busiest hour 12:00–13:00 · $310.00',
     shifts: [
          { label: 'Morning (18)', value: '$520.00' },
          { label: 'Evening (28)', value: '$764.50' },
     ],
     bestSellers: [
          { name: 'Iced Coffee', quantity: 40 },
          { name: 'Fish & Amok', quantity: 31 },
     ],
}

/** Phnom Penh time → ms */
const at = (local: string) => Date.parse(`${local}+07:00`)

const order = (local: string, o: Partial<DayOrder> = {}): DayOrder => ({
     placedAt: at(local),
     sold: true,
     cancelled: false,
     takeaway: false,
     subtotal: 10,
     total: 11,
     ...o,
})

describe('daily summary (Telegram)', () => {
     it('key numbers first (compared with last week), the details folded, text escaped', () => {
          expect(dailySummaryMessage(DAY, COPY, interpolate)).toBe(
               [
                    '📊 <b>Daily summary</b> — Kiri &lt;Café&gt; · Main',
                    'Tue 15 Dec 2026 · 06:00–23:00',
                    '',
                    '💰 <b>Net sales $1,199.80</b>  ▲ 8% vs last Tue',
                    'Total collected $1,284.50 · ≈ ៛5,266,000',
                    'Orders 46 · average $26.08  ▼ 3%',
                    '⚠️ Cash short −$3.50',
                    '',
                    '<blockquote expandable><b>Sales</b>',
                    'Gross sales $1,250.00',
                    'Discounts (5) −$38.20',
                    'Refunds (1) −$12.00',
                    'Net sales $1,199.80',
                    'VAT $84.70',
                    'Total collected $1,284.50',
                    '',
                    '<b>Payments</b>',
                    'KHQR (25) $702.00',
                    'Cash (18) $498.50',
                    '',
                    '<b>Cash drawer</b>',
                    'Expected $598.50 · Counted $595.00 · Short −$3.50',
                    '',
                    '<b>Orders</b>',
                    'Dine-in 30 · Takeaway 16 · Cancelled 2 ($18.00)',
                    'Busiest hour 12:00–13:00 · $310.00',
                    '',
                    '<b>Shifts</b>',
                    'Morning (18) $520.00',
                    'Evening (28) $764.50',
                    '',
                    '<b>Best sellers</b>',
                    '1. Iced Coffee ×40',
                    '2. Fish &amp; Amok ×31</blockquote>',
                    '',
                    '🤖 Sent automatically after the day closed',
               ].join('\n'),
          )
     })

     it('nothing to compare, no cash problem: no marks; an empty section is left out', () => {
          const message = dailySummaryMessage(
               {
                    ...DAY,
                    netChange: null,
                    averageChange: null,
                    cashAlert: null,
                    drawer: null,
                    riel: null,
                    shifts: [],
               },
               COPY,
               interpolate,
          )
          expect(message).toContain('💰 <b>Net sales $1,199.80</b>\nTotal collected $1,284.50\n')
          expect(message).toContain('Orders 46 · average $26.08\n\n')
          expect(message).not.toContain('⚠️')
          expect(message).not.toContain('Cash drawer')
          expect(message).not.toContain('Shifts')
     })

     it('sent before the day is over with nothing sold: "so far" and "No sales yet"', () => {
          const quiet: DailySummary = {
               ...DAY,
               soFar: '15:42',
               sentBy: 'Dara <Owner>',
               net: '$0.00',
               orders: 0,
               average: null,
               sales: DAY.sales.filter((l) => /Gross|Net|Total/.test(l.label)),
               payments: [],
          }
          expect(isQuietDay(quiet)).toBe(true)
          expect(isQuietDay(DAY)).toBe(false)
          expect(dailySummaryMessage(quiet, COPY, interpolate)).toBe(
               [
                    '📊 <b>Daily summary</b> — Kiri &lt;Café&gt; · Main',
                    'Tue 15 Dec 2026 · 06:00–23:00 · so far, at 15:42',
                    '',
                    'No sales yet.',
                    '',
                    '👤 Sent by Dara &lt;Owner&gt;',
               ].join('\n'),
          )
     })

     it('change vs last week', () => {
          expect(percentChange(108, 100)).toBe(8)
          expect(percentChange(97, 100)).toBe(-3)
          expect(percentChange(50, 0)).toBeNull()
          expect(percentChange(50, null)).toBeNull()
          expect(changeMark(8)).toBe('▲ 8%')
          expect(changeMark(-3)).toBe('▼ 3%')
          expect(changeMark(0)).toBe('= 0%')
     })

     it('last week up to the same time; order mix; busiest hour', () => {
          const orders = [
               order('2026-12-08T09:10:00', { discount: 2 }),
               order('2026-12-08T12:05:00', { takeaway: true, total: 20 }),
               order('2026-12-08T12:40:00', { takeaway: true, eatIn: true, total: 15 }),
               order('2026-12-08T19:00:00', { total: 30 }),
               order('2026-12-08T20:00:00', { sold: false, cancelled: true, total: 99 }),
          ]
          expect(salesUntil(orders)).toEqual({ net: 38, orders: 4 })
          expect(salesUntil(orders, at('2026-12-08T12:30:00'))).toEqual({ net: 18, orders: 2 })
          expect(orderMix(orders)).toEqual({ dineIn: 3, takeaway: 1, discounted: 1 })
          // 12:00–13:00 sold 35, 19:00 sold 30; the cancelled order doesn't count
          expect(busiestHour(orders)).toEqual({ hour: 12, total: 35 })
          expect(busiestHour([])).toBeNull()
     })

     it('the drawers closed that day, added up', () => {
          expect(drawersCheck([])).toBeNull()
          expect(
               drawersCheck([
                    { expected: 300, counted: 298.5, difference: -1.5, differenceKhr: 0 },
                    { expected: 298.5, counted: 296.5, difference: -2, differenceKhr: -2000 },
               ]),
          ).toEqual({ expected: 598.5, counted: 595, difference: -3.5, differenceKhr: -2000 })
     })

     it('the day to send: today once its last shift is over, else yesterday', () => {
          // All day (00:00–24:00): just after midnight, yesterday is over
          expect(lastClosedDay(at('2026-12-16T00:20:00'), [ALL_DAY])).toBe('2026-12-15')
          expect(lastClosedDay(at('2026-12-15T23:50:00'), [ALL_DAY])).toBe('2026-12-14')
          // Shifts 06:00–14:00 and 14:00–22:00: over at 22:00 the same evening
          const twoShifts: Shift[] = [
               { key: 'am', name: 'Morning', starts: 6 * 60, minutes: 8 * 60 },
               { key: 'pm', name: 'Evening', starts: 14 * 60, minutes: 8 * 60 },
          ]
          expect(lastClosedDay(at('2026-12-15T22:30:00'), twoShifts)).toBe('2026-12-15')
          expect(lastClosedDay(at('2026-12-16T00:20:00'), twoShifts)).toBe('2026-12-15')
          expect(lastClosedDay(at('2026-12-15T21:00:00'), twoShifts)).toBe('2026-12-14')
          // A night shift till 02:00: at 00:20 the day still runs, so the one before is sent
          const lateNight: Shift[] = [
               { key: 'day', name: 'Day', starts: 10 * 60, minutes: 16 * 60 },
          ]
          expect(lastClosedDay(at('2026-12-16T00:20:00'), lateNight)).toBe('2026-12-14')
          expect(lastClosedDay(at('2026-12-16T02:30:00'), lateNight)).toBe('2026-12-15')
     })
})
