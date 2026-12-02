import { describe, expect, it } from 'vitest'

import type { OrderStatus } from '@/modules/ordering/rules'

import {
     bestSellers,
     percentChange,
     salesMetrics,
     summarize,
     type SaleLine,
     type SaleOrder,
} from './sales-metrics'

const order = (status: OrderStatus, total: number, items: SaleLine[] = []): SaleOrder => ({
     status,
     total,
     items,
})
const line = (key: string, quantity: number, name = key): SaleLine => ({ key, name, quantity })

describe('summarize', () => {
     it('adds up sales, leaving cancelled orders out', () => {
          expect(
               summarize([order('served', 10.5), order('cancelled', 99), order('pending', 4.25)]),
          ).toEqual({ revenue: 14.75, orders: 2, avgTicket: 7.38, done: 1 })
     })

     it('counts served and completed orders as done', () => {
          expect(
               summarize([order('served', 1), order('completed', 1), order('ready', 1)]).done,
          ).toBe(2)
     })

     it('is all zero without orders', () => {
          expect(summarize([])).toEqual({ revenue: 0, orders: 0, avgTicket: 0, done: 0 })
     })

     it('rounds to cents (no floating-point dust)', () => {
          expect(summarize([order('served', 0.1), order('served', 0.2)]).revenue).toBe(0.3)
     })
})

describe('percentChange', () => {
     it('is the change in %, one decimal', () => {
          expect(percentChange(112.4, 100)).toBe(12.4)
          expect(percentChange(98.8, 100)).toBe(-1.2)
          expect(percentChange(0, 50)).toBe(-100)
     })

     it('is null when there is nothing to compare with', () => {
          expect(percentChange(10, 0)).toBeNull()
          expect(percentChange(0, 0)).toBeNull()
     })
})

describe('bestSellers', () => {
     it('ranks dishes by quantity across orders, ties by name', () => {
          const result = bestSellers([
               order('served', 0, [line('amok', 2), line('lok-lak', 1)]),
               order('pending', 0, [line('lok-lak', 1), line('coffee', 2)]),
          ])
          expect(result.map((d) => [d.key, d.quantity])).toEqual([
               ['amok', 2],
               ['coffee', 2],
               ['lok-lak', 2],
          ])
     })

     it('leaves cancelled orders out and keeps the top N', () => {
          const result = bestSellers(
               [
                    order('cancelled', 0, [line('a', 50)]),
                    order('served', 0, [line('b', 3), line('c', 2), line('d', 1)]),
               ],
               2,
          )
          expect(result.map((d) => d.key)).toEqual(['b', 'c'])
     })

     it('does not change the orders it reads', () => {
          const first = line('a', 1)
          bestSellers([order('served', 0, [first]), order('served', 0, [line('a', 4)])])
          expect(first.quantity).toBe(1)
     })
})

describe('salesMetrics', () => {
     it('compares today with yesterday up to the same time', () => {
          const m = salesMetrics({
               today: [order('served', 30), order('completed', 20), order('preparing', 10)],
               yesterday: [order('served', 40), order('served', 10)],
               open: [],
          })
          expect(m.revenue).toEqual({ value: 60, change: 20 })
          expect(m.orders).toEqual({ value: 3, change: 50 })
          expect(m.avgTicket).toEqual({ value: 20, change: -20 })
          expect(m.completed).toEqual({ value: 2, rate: 67 })
     })

     it('counts orders still to serve, and the late ones (15 min, not "ready")', () => {
          const m = salesMetrics({
               today: [],
               yesterday: [],
               open: [
                    { status: 'pending', waitMinutes: 16 },
                    { status: 'preparing', waitMinutes: 3 },
                    { status: 'ready', waitMinutes: 40 },
                    { status: 'served', waitMinutes: 90 },
               ],
          })
          expect(m.pending).toEqual({ value: 3, late: 1 })
     })

     it('has no rate or change on a first day', () => {
          const m = salesMetrics({ today: [], yesterday: [], open: [] })
          expect(m.completed.rate).toBeNull()
          expect(m.revenue.change).toBeNull()
          expect(m.bestSellers).toEqual([])
          expect(m.placedToday).toBe(0)
     })

     it('has no avg. ticket before the first order (not "$0, ↓ 100%")', () => {
          const m = salesMetrics({ today: [], yesterday: [order('served', 12)], open: [] })
          expect(m.avgTicket).toEqual({ value: null, change: null })
          // Sales and orders really did drop vs this time yesterday
          expect(m.revenue.change).toBe(-100)
     })

     it('counts cancelled orders as placed, but not as sales', () => {
          const m = salesMetrics({ today: [order('cancelled', 9)], yesterday: [], open: [] })
          expect(m.placedToday).toBe(1)
          expect(m.orders.value).toBe(0)
          expect(m.avgTicket.value).toBeNull()
     })
})
