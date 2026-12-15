import { describe, expect, it } from 'vitest'

import { shiftBreakdown } from './shift-breakdown'
import type { ShiftRow } from './sales-summary'

const ZERO = {
     orders: 0,
     gross: 0,
     discounts: 0,
     refunds: 0,
     net: 0,
     serviceCharge: 0,
     vat: 0,
     total: 0,
     cancelled: 0,
     cancelledValue: 0,
}
const row = (day: string, shift: string | null, amounts: Partial<typeof ZERO>): ShiftRow => ({
     ...ZERO,
     ...amounts,
     outlet: { id: 1, name: 'Main' },
     day,
     shift: shift ? { key: shift.toLowerCase(), name: shift } : null,
})

describe('sales by shift', () => {
     it('adds each shift up over the days, in order, outside shifts last; share and busiest', () => {
          const list = shiftBreakdown([
               row('2026-12-14', 'Morning', { orders: 5, net: 100, total: 110 }),
               row('2026-12-14', null, { orders: 1, net: 20, total: 22 }),
               row('2026-12-14', 'Lunch', {
                    orders: 8,
                    net: 300,
                    total: 330,
                    cancelled: 1,
                    cancelledValue: 6,
               }),
               row('2026-12-15', 'Morning', { orders: 7, net: 210.4, total: 222.1 }),
               row('2026-12-15', 'Lunch', {
                    orders: 11,
                    net: 220,
                    total: 226.4,
                    cancelled: 1,
                    cancelledValue: 12,
               }),
          ])
          expect(list.map((s) => s.token)).toEqual(['Morning', 'Lunch', 'outside'])
          expect(list[0]).toMatchObject({ orders: 12, net: 310.4, total: 332.1, busiest: false })
          expect(list[1]).toMatchObject({
               orders: 19,
               net: 520,
               total: 556.4,
               cancelled: 2,
               cancelledValue: 18,
               busiest: true,
          })
          // 310.4 / 850.4, 520 / 850.4, 20 / 850.4
          expect(list.map((s) => s.share)).toEqual([37, 61, 2])
     })

     it('one shift: no busiest; nothing sold: no share', () => {
          expect(shiftBreakdown([row('2026-12-15', 'Day', { orders: 3, net: 30 })])).toMatchObject([
               { share: 100, busiest: false },
          ])
          expect(
               shiftBreakdown([row('2026-12-15', 'Morning', {}), row('2026-12-15', 'Evening', {})]),
          ).toMatchObject([
               { share: 0, busiest: false },
               { share: 0, busiest: false },
          ])
     })
})
