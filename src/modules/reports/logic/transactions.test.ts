import { describe, expect, it } from 'vitest'

import type { OrderStatus } from '@/modules/ordering/rules'

import type { SummaryOrder } from './sales-summary'
import {
     filterTransactions,
     inTimeWindow,
     minuteOfDay,
     NOBODY,
     parseTransactionsQuery,
     TRANSACTIONS_PAGE_SIZE,
     transactionsHref,
} from './transactions'

const MORNING = { key: 'm', name: 'Morning', position: 0 }
const NIGHT = { key: 'n', name: 'Night', position: 2 }

let next = 1
const order = (
     status: OrderStatus,
     total: number,
     more: Partial<SummaryOrder> = {},
): SummaryOrder => {
     const id = next++
     return {
          id,
          number: `ORD-261202-${String(id).padStart(4, '0')}`,
          outlet: { id: 1, name: 'Main' },
          placedAt: id,
          businessDay: '2026-12-02',
          shift: MORNING,
          table: 'T01',
          takeaway: false,
          status,
          subtotal: total,
          serviceCharge: 0,
          vat: 0,
          total,
          servedBy: 'Dara',
          lines: [],
          ...more,
     }
}
const query = (params: Record<string, string> = {}) => parseTransactionsQuery(params)

describe('parseTransactionsQuery / transactionsHref', () => {
     it('reads the filters and writes them back, keeping the report’s own', () => {
          const q = query({ tab: 'sales', q: ' T02 ', txShift: 'Night', staff: 'Dara', page: '2' })
          expect(q).toEqual({
               tab: 'sales',
               q: 'T02',
               page: 2,
               shift: 'Night',
               fromTime: '',
               toTime: '',
               staff: 'Dara',
               size: 25,
          })
          expect(transactionsHref('/reports', { from: '2026-12-01' }, q, { staff: '' })).toBe(
               '/reports?from=2026-12-01&tab=sales&q=T02&txShift=Night',
          )
          expect(query({ tab: 'nope' }).tab).toBe('all')
          // Rows per page: one of the offered sizes, written back unless it is the default
          expect(query({ size: '50' }).size).toBe(50)
          expect(query({ size: '7' }).size).toBe(25)
          expect(transactionsHref('/reports', {}, query({ size: '100' }), { page: 2 })).toBe(
               '/reports?size=100&page=2',
          )
     })
})

describe('filterTransactions', () => {
     const orders = [
          order('completed', 10, { table: 'T02' }),
          order('served', 20, { shift: NIGHT, servedBy: 'Sokha' }),
          order('cancelled', 7, { servedBy: null }),
          order('completed', 30, { shift: null }),
     ]

     it('every transaction, newest first; totals count sales apart from cancelled', () => {
          const r = filterTransactions(orders, query())
          expect(r.rows.map((o) => o.total)).toEqual([30, 7, 20, 10])
          expect(r.counts).toEqual({ all: 4, sales: 3, cancelled: 1 })
          expect(r.totals).toMatchObject({ sales: 3, total: 60, cancelled: 1, cancelledValue: 7 })
     })

     it('filters by tab, shift, staff and search; the tab counts follow the other filters', () => {
          expect(filterTransactions(orders, query({ tab: 'cancelled' })).rows).toHaveLength(1)
          const night = filterTransactions(orders, query({ txShift: 'Night' }))
          expect(night.rows.map((o) => o.total)).toEqual([20])
          expect(filterTransactions(orders, query({ txShift: 'outside' })).totals.total).toBe(30)
          const nobody = filterTransactions(orders, query({ staff: NOBODY }))
          expect(nobody.counts).toEqual({ all: 1, sales: 0, cancelled: 1 })
          expect(filterTransactions(orders, query({ q: 't02' })).rows.map((o) => o.total)).toEqual([
               10,
          ])
          expect(filterTransactions(orders, query({ q: 'sokha' })).totals.total).toBe(20)
     })

     it('offers every shift (in order) and every staff member (nobody last)', () => {
          const r = filterTransactions(orders, query({ staff: 'Sokha' }))
          expect(r.shifts.map((s) => s.token)).toEqual(['Morning', 'Night', 'outside'])
          expect(r.staff).toEqual(['Dara', 'Sokha', NOBODY])
     })

     it('pages by the chosen size', () => {
          const many = Array.from({ length: 23 }, () => order('served', 1))
          const r = filterTransactions(many, query({ size: '10', page: '3' }))
          expect([r.totalPages, r.rows.length]).toEqual([3, 3])
     })

     it('pages the rows but totals all of them', () => {
          const many = Array.from({ length: TRANSACTIONS_PAGE_SIZE + 3 }, () => order('served', 1))
          const r = filterTransactions(many, query({ page: '9' }))
          expect(r.page).toBe(2)
          expect(r.totalPages).toBe(2)
          expect(r.rows).toHaveLength(3)
          expect(r.totals.total).toBe(TRANSACTIONS_PAGE_SIZE + 3)
     })
})

describe('time of day', () => {
     // 2026-12-02 at the restaurant (UTC+7): hh:mm → ms
     const at = (hh: number, mm = 0) => Date.UTC(2026, 11, 2, hh - 7, mm)

     it('reads the restaurant clock and only well-formed times', () => {
          expect(minuteOfDay(at(14, 5))).toBe(14 * 60 + 5)
          expect(minuteOfDay(at(1, 30))).toBe(90)
          const q = query({ txFrom: '11:00', txTo: '25:00' })
          expect([q.fromTime, q.toTime]).toEqual(['11:00', ''])
          expect(transactionsHref('/r', {}, query({ txFrom: '11:00', txTo: '14:00' }))).toBe(
               '/r?txFrom=11%3A00&txTo=14%3A00',
          )
     })

     it('keeps [from, to), open ends, and windows past midnight', () => {
          expect(inTimeWindow(600, '', '')).toBe(true)
          expect(inTimeWindow(11 * 60, '11:00', '14:00')).toBe(true)
          expect(inTimeWindow(14 * 60, '11:00', '14:00')).toBe(false)
          expect(inTimeWindow(23 * 60, '22:00', '')).toBe(true)
          expect(inTimeWindow(5 * 60, '', '06:00')).toBe(true)
          expect(inTimeWindow(23 * 60 + 30, '22:00', '02:00')).toBe(true)
          expect(inTimeWindow(75, '22:00', '02:00')).toBe(true)
          expect(inTimeWindow(12 * 60, '22:00', '02:00')).toBe(false)
     })

     it('filters the transactions by when they were placed', () => {
          const orders = [
               order('served', 5, { placedAt: at(9) }),
               order('served', 7, { placedAt: at(12, 30) }),
               order('served', 11, { placedAt: at(23) }),
          ]
          expect(
               filterTransactions(orders, query({ txFrom: '12:00', txTo: '13:00' })).totals.total,
          ).toBe(7)
          expect(
               filterTransactions(orders, query({ txFrom: '22:00', txTo: '10:00' })).totals.total,
          ).toBe(16)
     })
})
