import { describe, expect, it } from 'vitest'

import type { OrderStatus } from '@/modules/ordering/rules'
import { ACCOUNT_DEFAULTS } from '@/modules/tenancy/rules'

import {
     isBalanced,
     itemRows,
     journal,
     salesSummaryReport,
     shiftRows,
     staffRows,
     type SummaryOrder,
} from './sales-summary'

const MAIN = { id: 1, name: 'Main' }
const RIVERSIDE = { id: 2, name: 'Riverside' }
const MORNING = { key: 'm', name: 'Morning', position: 0 }
const NIGHT = { key: 'n', name: 'Night', position: 2 }

let next = 1
/** An order of `subtotal` with 5% service and 10% VAT (exact cents) */
const order = (
     status: OrderStatus,
     subtotal: number,
     more: Partial<SummaryOrder> = {},
): SummaryOrder => {
     const serviceCharge = Math.round(subtotal * 5) / 100
     const vat = Math.round((subtotal + serviceCharge) * 10) / 100
     const id = next++
     return {
          id,
          number: `ORD-261202-${String(id).padStart(4, '0')}`,
          outlet: MAIN,
          placedAt: id,
          businessDay: '2026-12-02',
          shift: MORNING,
          table: 'T01',
          takeaway: false,
          status,
          subtotal,
          serviceCharge,
          vat,
          total: Math.round((subtotal + serviceCharge + vat) * 100) / 100,
          servedBy: 'Dara',
          lines: [
               {
                    key: 'amok',
                    name: 'Fish Amok',
                    category: { key: 'c1', name: 'Khmer' },
                    quantity: 1,
                    revenue: subtotal,
               },
          ],
          ...more,
     }
}

describe('shiftRows', () => {
     it('sums sold orders per day · branch · shift; cancelled apart; unfinished left out', () => {
          const rows = shiftRows([
               order('served', 20),
               order('completed', 10),
               order('cancelled', 8),
               order('preparing', 50),
          ])
          expect(rows).toHaveLength(1)
          expect(rows[0]).toMatchObject({
               day: '2026-12-02',
               shift: { key: 'm', name: 'Morning' },
               orders: 2,
               gross: 30,
               discounts: 0,
               refunds: 0,
               net: 30,
               serviceCharge: 1.5,
               vat: 3.15,
               total: 34.65,
               cancelled: 1,
               cancelledValue: 9.24,
          })
     })

     it('orders days, branches and shifts; "outside shifts" last in its day', () => {
          const rows = shiftRows([
               order('served', 1, { shift: null }),
               order('served', 1, { shift: NIGHT }),
               order('served', 1, { businessDay: '2026-12-01' }),
               order('served', 1, { outlet: RIVERSIDE }),
               order('served', 1),
          ])
          expect(
               rows.map((r) => `${r.day} ${r.outlet.name} ${r.shift?.name ?? 'outside'}`),
          ).toEqual([
               '2026-12-01 Main Morning',
               '2026-12-02 Main Morning',
               '2026-12-02 Main Night',
               '2026-12-02 Main outside',
               '2026-12-02 Riverside Morning',
          ])
     })
})

describe('staffRows', () => {
     it('sales per staff member who served; "nobody recorded" last', () => {
          const rows = staffRows([
               order('served', 10, { servedBy: 'Dara' }),
               order('served', 30, { servedBy: 'Sophea' }),
               order('served', 5, { servedBy: null }),
               order('served', 10, { servedBy: 'Dara' }),
               order('cancelled', 99, { servedBy: 'Dara' }),
          ])
          expect(rows.map((r) => [r.name, r.orders, r.net])).toEqual([
               ['Sophea', 1, 30],
               ['Dara', 2, 20],
               [null, 1, 5],
          ])
     })
})

describe('itemRows', () => {
     it('units and gross per dish, sold orders only, with the category', () => {
          const rows = itemRows([
               order('served', 13, {
                    lines: [
                         {
                              key: 'amok',
                              name: 'Fish Amok',
                              category: { key: 'c', name: 'Khmer' },
                              quantity: 2,
                              revenue: 13,
                         },
                    ],
               }),
               order('served', 4, {
                    lines: [
                         { key: 'old', name: 'Old dish', category: null, quantity: 4, revenue: 4 },
                    ],
               }),
               order('cancelled', 65),
          ])
          expect(rows).toEqual([
               { key: 'old', name: 'Old dish', category: null, quantity: 4, gross: 4 },
               { key: 'amok', name: 'Fish Amok', category: 'Khmer', quantity: 2, gross: 13 },
          ])
     })
})

describe('journal', () => {
     it('one balanced entry per branch per day: Dr clearing = Cr sales + service + VAT', () => {
          const report = salesSummaryReport(
               [order('served', 20), order('served', 10, { outlet: RIVERSIDE })],
               ACCOUNT_DEFAULTS,
          )
          const main = report.journal.filter((l) => l.outlet.id === 1)
          expect(main.map((l) => [l.code, l.debit, l.credit])).toEqual([
               ['1200', 23.1, 0],
               ['4000', 0, 20],
               ['4100', 0, 1],
               ['2100', 0, 2.1],
          ])
          expect(report.journal.filter((l) => l.outlet.id === 2)).toHaveLength(4)
          expect(report.balanced).toBe(true)
     })

     it('no entry for a day without sales; no line of 0', () => {
          expect(journal([], ACCOUNT_DEFAULTS)).toEqual([])
          const report = salesSummaryReport(
               [
                    order('cancelled', 20),
                    order('served', 10, { serviceCharge: 0, vat: 0, total: 10 }),
               ],
               ACCOUNT_DEFAULTS,
          )
          expect(report.journal.map((l) => l.account)).toEqual(['clearing', 'sales'])
          expect(isBalanced(report.journal)).toBe(true)
     })
})

describe('salesSummaryReport', () => {
     it('the grand total is the sum of every day, and equals what the orders were charged', () => {
          const orders = [
               order('served', 12.35),
               order('served', 7.8, { businessDay: '2026-12-01' }),
               order('completed', 3.33, { shift: NIGHT }),
          ]
          const report = salesSummaryReport(orders, ACCOUNT_DEFAULTS)
          expect(report.days).toHaveLength(2)
          expect(report.total.orders).toBe(3)
          expect(report.total.total).toBe(
               Math.round(orders.reduce((s, o) => s + o.total, 0) * 100) / 100,
          )
          expect(report.total.net + report.total.serviceCharge + report.total.vat).toBeCloseTo(
               report.total.total,
               2,
          )
     })

     it('lists every order (cancelled too) by time', () => {
          const late = order('cancelled', 5, { placedAt: 100 })
          const early = order('served', 5, { placedAt: 50 })
          expect(
               salesSummaryReport([late, early], ACCOUNT_DEFAULTS).orders.map((o) => o.id),
          ).toEqual([early.id, late.id])
     })
})
