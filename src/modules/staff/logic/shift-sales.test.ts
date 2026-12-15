import { describe, expect, it } from 'vitest'

import { drawerOff, shiftDrawer } from './shift-drawer'
import { type ActivityOrder, asShiftReport, shiftReport, shiftSales } from './shift-sales'

const DARA = 1
const SOKHA = 2
const window = { from: 1_000, to: 9_000 }

const order = (
     id: number,
     total: number,
     activity: ActivityOrder['activity'],
     status: ActivityOrder['status'] = 'served',
): ActivityOrder => ({
     id,
     number: `ORD-${id}`,
     table: 'T01',
     status,
     subtotal: total - 1,
     serviceCharge: 0.5,
     vat: 0.5,
     total,
     activity,
})

const orders = [
     order(1, 10, [
          { at: 1_500, status: 'confirmed', staff: SOKHA },
          { at: 2_000, status: 'served', staff: DARA },
     ]),
     order(2, 20, [{ at: 3_000, status: 'served', staff: DARA }], 'completed'),
     // Served by Dara before the shift opened
     order(3, 99, [{ at: 500, status: 'served', staff: DARA }]),
     order(4, 30, [{ at: 4_000, status: 'served', staff: SOKHA }]),
     order(5, 7, [{ at: 5_000, status: 'cancelled', staff: DARA }], 'cancelled'),
]

describe('shiftSales', () => {
     it('counts only the orders this person served while the shift was open', () => {
          const sales = shiftSales(orders, DARA, window)
          expect(sales.rows.map((r) => r.order.id)).toEqual([2, 1])
          expect(sales).toMatchObject({
               served: 2,
               net: 28,
               serviceCharge: 1,
               vat: 1,
               total: 30,
               cancelled: 1,
               cancelledValue: 7,
               steps: 3,
          })
          expect(shiftSales(orders, SOKHA, window)).toMatchObject({
               served: 1,
               total: 30,
               steps: 2,
          })
     })

     it('the report adds the time, and reads back from the database', () => {
          const record = {
               mode: 'manual' as const,
               clockIn: 0,
               clockOut: 3_600_000,
               planned: null,
               breaks: [{ start: 600_000, end: 1_200_000 }],
          }
          const report = shiftReport(record, shiftSales(orders, DARA, window), 9_999_999)
          expect(report).toMatchObject({
               workedMinutes: 50,
               breakMinutes: 10,
               breaks: 1,
               total: 30,
          })
          expect('rows' in report).toBe(false)
          expect(asShiftReport(JSON.parse(JSON.stringify(report)))).toEqual(report)
          expect(asShiftReport({ total: 1 })).toBeNull()
     })

     it("takes the bills' discounts off net sales, and adds up the dishes sold", () => {
          const dish = (key: string, quantity: number, revenue: number) => ({
               key,
               name: { en: key },
               quantity,
               revenue,
          })
          const sales = shiftSales(
               [
                    {
                         ...order(1, 10, [{ at: 2_000, status: 'served', staff: DARA }]),
                         discount: 1.5,
                         items: [dish('coffee', 2, 5), dish('amok', 1, 4)],
                    },
                    {
                         ...order(2, 20, [{ at: 3_000, status: 'served', staff: DARA }]),
                         items: [dish('coffee', 3, 7.5), dish('lok-lak', 1, 11.5)],
                    },
               ],
               DARA,
               window,
          )
          expect(sales).toMatchObject({ gross: 28, discounts: 1, discounted: 1.5, net: 26.5 })
          expect(sales.topItems.map((i) => [i.key, i.quantity, i.revenue])).toEqual([
               ['coffee', 5, 12.5],
               ['lok-lak', 1, 11.5],
               ['amok', 1, 4],
          ])
     })

     it('keeps the drawer and the place, and still reads reports saved before them', () => {
          const record = {
               mode: 'manual' as const,
               clockIn: 0,
               clockOut: 3_600_000,
               planned: null,
               breaks: [],
          }
          const drawer = shiftDrawer({
               float: 50,
               floatKhr: 40_000,
               cashSales: 260,
               payOuts: 3,
               refunds: 2,
               expected: 305,
               counted: 303,
               countedKhr: 40_000,
               difference: -2,
               differenceKhr: 0,
          })
          expect(drawer).toMatchObject({ paidOut: 5, payIns: 0, difference: -2 })
          expect(drawerOff(drawer)).toBe(true)
          expect(drawerOff({ ...drawer, difference: 0 })).toBe(false)
          const report = shiftReport(
               record,
               shiftSales(orders, DARA, window),
               9_999_999,
               undefined,
               {
                    drawer,
                    place: { role: 'cashier', restaurant: 'Kiri', outlet: 'Main' },
               },
          )
          expect(asShiftReport(JSON.parse(JSON.stringify(report)))).toEqual(report)
          // Saved before 2026-12-15: no gross, discounts, items, drawer or place
          const {
               gross: _g,
               discounts: _d,
               discounted: _x,
               topItems: _t,
               drawer: _r,
               place: _p,
               ...old
          } = report
          expect(asShiftReport(old)).toEqual(old)
          expect(asShiftReport({ ...old, drawer: { float: 1 } })).toEqual(old)
     })
})
