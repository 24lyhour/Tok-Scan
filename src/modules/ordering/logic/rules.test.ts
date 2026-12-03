import { describe, expect, it } from 'vitest'

import { canMove, isActive, nextStatus, nextTap, tapSteps } from './lifecycle'
import {
     nextSequence,
     orderDay,
     orderNumber,
     sessionNumber,
     shortOrderNumber,
     startOfRestaurantDay,
} from './numbers'
import { lineTotal, orderTotals } from './totals'
import { tableStatusOf } from './table-status'

describe('lifecycle', () => {
     it('one step forward at a time', () => {
          expect(nextStatus('pending')).toBe('confirmed')
          expect(nextStatus('ready')).toBe('served')
          expect(nextStatus('completed')).toBeNull()
          expect(canMove('pending', 'confirmed')).toBe(true)
          expect(canMove('pending', 'ready')).toBe(false)
          expect(canMove('served', 'preparing')).toBe(false)
     })
     it('Accept = start cooking: one tap from New to Preparing, Accepted recorded on the way', () => {
          expect(nextTap('pending')).toBe('preparing')
          expect(nextTap('preparing')).toBe('ready')
          expect(nextTap('completed')).toBeNull()
          expect(tapSteps('pending', 'preparing')).toEqual(['confirmed', 'preparing'])
          expect(tapSteps('confirmed', 'preparing')).toEqual(['preparing'])
          expect(tapSteps('ready', 'served')).toEqual(['served'])
          expect(tapSteps('pending', 'ready')).toBeNull()
          expect(tapSteps('pending', 'cancelled')).toEqual(['cancelled'])
          expect(tapSteps('preparing', 'cancelled')).toBeNull()
     })
     it('cancel only before cooking starts', () => {
          expect(canMove('pending', 'cancelled')).toBe(true)
          expect(canMove('confirmed', 'cancelled')).toBe(true)
          expect(canMove('preparing', 'cancelled')).toBe(false)
          expect(canMove('served', 'cancelled')).toBe(false)
     })
     it('active = not finished', () => {
          expect(isActive('ready')).toBe(true)
          expect(isActive('completed')).toBe(false)
          expect(isActive('cancelled')).toBe(false)
     })
})

describe('numbers', () => {
     it('the day in Phnom Penh (UTC+7)', () => {
          // 1 Dec 2026, 20:00 UTC = 2 Dec 03:00 in Phnom Penh
          expect(orderDay(new Date('2026-12-01T20:00:00Z'))).toBe('261202')
     })
     it('ORD-YYMMDD-NNNN, counted per day', () => {
          expect(orderNumber('261201', 7)).toBe('ORD-261201-0007')
          expect(nextSequence([], '261201')).toBe(1)
          expect(
               nextSequence(['ORD-261201-0001', 'ORD-261201-0009', 'ORD-261130-0042'], '261201'),
          ).toBe(10)
     })
     it('today starts at midnight in Phnom Penh', () => {
          expect(startOfRestaurantDay(new Date('2026-12-01T20:00:00Z')).toISOString()).toBe(
               '2026-12-01T17:00:00.000Z',
          )
     })
     it('visit number and the short form', () => {
          expect(sessionNumber('T07', new Date('2026-12-01T04:43:00Z'))).toBe('S-T07-1143')
          expect(shortOrderNumber('ORD-261201-0152')).toBe('#0152')
     })
})

describe('totals', () => {
     it('subtotal → service charge → VAT, in cents', () => {
          const lines = [{ lineTotal: lineTotal(6.5, 2) }, { lineTotal: lineTotal(2, 1) }]
          expect(orderTotals(lines, { serviceChargePercent: 5, vatPercent: 10 })).toEqual({
               subtotal: 15,
               serviceCharge: 0.75,
               vat: 1.58,
               total: 17.33,
          })
     })
     it('no taxes switched on', () => {
          expect(
               orderTotals([{ lineTotal: 4.5 }], { serviceChargePercent: null, vatPercent: null }),
          ).toEqual({ subtotal: 4.5, serviceCharge: 0, vat: 0, total: 4.5 })
     })
})

describe('tableStatusOf', () => {
     it('free, ordering, eating, waiting for the bill', () => {
          expect(tableStatusOf(null, [])).toBe('available')
          expect(tableStatusOf({ status: 'open' }, ['pending', 'served'])).toBe('ordering')
          expect(tableStatusOf({ status: 'open' }, ['preparing'])).toBe('occupied')
          expect(tableStatusOf({ status: 'awaiting_payment' }, ['served'])).toBe('awaiting')
          expect(tableStatusOf({ status: 'closed' }, ['completed'])).toBe('available')
     })
})
