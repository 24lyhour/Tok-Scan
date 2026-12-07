import { describe, expect, it } from 'vitest'

import type { OrderStatus } from '@/modules/ordering/rules'
import { ACCOUNT_DEFAULTS } from '@/modules/tenancy/rules'

import {
     isBalanced,
     itemRows,
     journal,
     salesSummaryReport,
     shiftRows,
     splitByShare,
     splitRefund,
     staffRows,
     type SummaryOrder,
     type SummaryRefund,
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

describe('with billing: discounts and refunds (decided 2026-12-07)', () => {
     // A refund with no bill: all of it is sales
     const refund = (amount: number, more: Partial<SummaryRefund> = {}): SummaryRefund => ({
          outlet: MAIN,
          businessDay: '2026-12-02',
          shift: MORNING,
          amount,
          net: amount,
          serviceCharge: 0,
          vat: 0,
          ...more,
     })

     it('splits a refund like its bill: sales, service charge and VAT', () => {
          // A $20.79 bill: $18 sales, $0.90 service, $1.89 VAT — all given back
          const split = splitRefund(20.79, { net: 18, serviceCharge: 0.9, vat: 1.89 })
          expect(split).toEqual({ net: 18, serviceCharge: 0.9, vat: 1.89 })
          const [row] = shiftRows(
               [order('completed', 18, { serviceCharge: 0.9, vat: 1.89, total: 20.79 })],
               [refund(20.79, split)],
          )
          // The sale and its refund cancel out in every column
          expect(row).toMatchObject({ refunds: 18, net: 0, serviceCharge: 0, vat: 0, total: 0 })
          expect(splitRefund(5, null)).toEqual({ net: 5, serviceCharge: 0, vat: 0 })
     })

     it("takes a paid order's discount off its net sales; service and VAT are the bill's", () => {
          // $20.00, 10% off → $18.00; service 5% $0.90; VAT 10% $1.89 → $20.79
          const paid = order('completed', 20, {
               discount: 2,
               serviceCharge: 0.9,
               vat: 1.89,
               total: 20.79,
          })
          const [row] = shiftRows([paid])
          expect(row).toMatchObject({
               gross: 20,
               discounts: 2,
               net: 18,
               serviceCharge: 0.9,
               vat: 1.89,
               total: 20.79,
          })
     })

     it('counts a refund in the shift it was given back, less net and less collected', () => {
          const rows = shiftRows(
               [order('completed', 10)],
               [refund(3), refund(4, { businessDay: '2026-12-03', shift: NIGHT })],
          )
          expect(rows.map((r) => [r.day, r.shift?.key, r.refunds, r.net, r.total])).toEqual([
               ['2026-12-02', 'm', 3, 7, 8.55],
               // A day with only a refund: a row of its own, below 0
               ['2026-12-03', 'n', 4, -4, -4],
          ])
     })

     it('keeps the journal balanced on a day whose refunds are more than its sales', () => {
          const report = salesSummaryReport([order('completed', 10)], ACCOUNT_DEFAULTS, [
               refund(25),
          ])
          expect(report.balanced).toBe(true)
          // Net −15 → sales on the debit side; collected −13.45 → clearing on the credit side
          const sales = report.journal.find((l) => l.account === 'sales')!
          const clearing = report.journal.find((l) => l.account === 'clearing')!
          expect([sales.debit, sales.credit]).toEqual([15, 0])
          expect([clearing.debit, clearing.credit]).toEqual([0, 13.45])
     })

     it('gives sales by staff the net after discount', () => {
          const [row] = staffRows([order('completed', 20, { discount: 5 })])
          expect(row!.net).toBe(15)
     })
})

describe('splitByShare', () => {
     it('splits exactly to the cent by weight', () => {
          const parts = splitByShare(1, [1, 1, 1])
          expect(parts.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
          expect(parts).toEqual([0.34, 0.33, 0.33])
          expect(splitByShare(2.95, [20, 9.5])).toEqual([2, 0.95])
     })

     it('splits evenly without weights, and nothing for no parts', () => {
          expect(splitByShare(0.1, [0, 0])).toEqual([0.05, 0.05])
          expect(splitByShare(5, [])).toEqual([])
     })
})
