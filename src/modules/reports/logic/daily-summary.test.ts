import { describe, expect, it } from 'vitest'

import { ALL_DAY, type Shift } from '@/modules/tenancy/rules'
import { interpolate } from '@/shared/i18n/format'

import {
     dailySummaryMessage,
     type DailySummary,
     type DailySummaryCopy,
     isQuietDay,
     lastClosedDay,
} from './daily-summary'

const COPY: DailySummaryCopy = {
     title: 'Daily summary',
     soFar: 'so far, at {time}',
     file: 'Sales summary {day} (Excel)',
     total: 'Total collected {amount}',
     orders: 'Orders {count}',
     average: 'average {amount}',
     bestSellers: 'Best sellers',
     quiet: 'No sales yet.',
}

const DAY: DailySummary = {
     restaurant: 'Kiri <Café>',
     outlet: 'Main',
     day: '15 Dec 2026',
     soFar: null,
     total: '$1,284.50',
     orders: 46,
     average: '$27.92',
     shifts: [
          { name: 'Morning', total: '$520.00', orders: 18 },
          { name: 'Evening', total: '$764.50', orders: 28 },
     ],
     sums: [
          { label: 'Gross sales', value: '$1,250.00' },
          { label: 'Discounts', value: '−$38.20' },
     ],
     taxes: [{ label: 'VAT', value: '$49.70' }],
     cancelled: '2 cancelled ($18.00)',
     payments: [
          { method: 'KHQR', amount: '$702.00' },
          { method: 'Cash', amount: '$498.50' },
     ],
     bestSellers: [
          { name: 'Iced Coffee', quantity: 40 },
          { name: 'Fish & Amok', quantity: 31 },
     ],
}

/** Phnom Penh time → ms */
const at = (local: string) => Date.parse(`${local}+07:00`)

describe('daily summary (Telegram)', () => {
     it('a whole day: totals, each shift, details, payments and best sellers, text escaped', () => {
          expect(dailySummaryMessage(DAY, COPY, interpolate)).toBe(
               [
                    '📊 <b>Daily summary</b> · Kiri &lt;Café&gt; · Main',
                    '15 Dec 2026',
                    '',
                    '<b>Total collected $1,284.50</b>',
                    'Orders 46 · average $27.92',
                    '• Morning $520.00 · Orders 18',
                    '• Evening $764.50 · Orders 28',
                    '',
                    'Gross sales $1,250.00',
                    'Discounts −$38.20',
                    'VAT $49.70',
                    '2 cancelled ($18.00)',
                    '',
                    '💳 KHQR $702.00 · Cash $498.50',
                    '',
                    '🍽 <b>Best sellers</b>',
                    '1. Iced Coffee ×40',
                    '2. Fish &amp; Amok ×31',
               ].join('\n'),
          )
     })

     it('sent before the day is over: "so far"; nothing sold yet says so', () => {
          const quiet = {
               ...DAY,
               soFar: '15:42',
               total: '$0.00',
               orders: 0,
               average: null,
               shifts: [],
               sums: [],
               taxes: [],
               cancelled: null,
               payments: [],
               bestSellers: [],
          }
          expect(isQuietDay(quiet)).toBe(true)
          expect(isQuietDay(DAY)).toBe(false)
          expect(dailySummaryMessage(quiet, COPY, interpolate)).toBe(
               [
                    '📊 <b>Daily summary</b> · Kiri &lt;Café&gt; · Main',
                    '15 Dec 2026 · so far, at 15:42',
                    '',
                    '<b>Total collected $0.00</b>',
                    'Orders 0',
                    '',
                    'No sales yet.',
               ].join('\n'),
          )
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
