import { describe, expect, it } from 'vitest'

import { ORDER_STATUSES } from '../collections/orders/constants'
import {
     autoPrintsKitchen,
     columnOf,
     forKitchenTicket,
     kitchenGets,
     kitchenPrintItems,
     isOverdue,
     kitchenSteps,
     ticketClock,
     usesKitchen,
     usesPosTables,
     guestsPayFirst,
} from './kitchen'
import { taxesFor } from './totals'

describe('kitchen display', () => {
     it('puts each active order in one column', () => {
          expect(columnOf('pending')).toBe('new')
          expect(columnOf('confirmed')).toBe('preparing')
          expect(columnOf('preparing')).toBe('preparing')
          expect(columnOf('ready')).toBe('ready')
          for (const done of ['served', 'completed', 'cancelled'] as const) {
               expect(columnOf(done)).toBeNull()
          }
     })

     it('Accept = start cooking: Confirmed and Preparing in one tap', () => {
          expect(kitchenSteps('pending', 'preparing')).toEqual(['confirmed', 'preparing'])
     })

     it('Mark ready from Preparing, or straight from Accepted (Orders page)', () => {
          expect(kitchenSteps('preparing', 'ready')).toEqual(['ready'])
          expect(kitchenSteps('confirmed', 'ready')).toEqual(['preparing', 'ready'])
     })

     it('Served only from Ready', () => {
          expect(kitchenSteps('ready', 'served')).toEqual(['served'])
          expect(kitchenSteps('preparing', 'served')).toBeNull()
          expect(kitchenSteps('pending', 'served')).toBeNull()
     })

     it('Reject only before cooking starts', () => {
          expect(kitchenSteps('pending', 'cancelled')).toEqual(['cancelled'])
          expect(kitchenSteps('confirmed', 'cancelled')).toEqual(['cancelled'])
          expect(kitchenSteps('preparing', 'cancelled')).toBeNull()
          expect(kitchenSteps('ready', 'cancelled')).toBeNull()
     })

     it('refuses a button from another column (another device moved the order first)', () => {
          expect(kitchenSteps('preparing', 'preparing')).toBeNull()
          expect(kitchenSteps('ready', 'ready')).toBeNull()
          expect(kitchenSteps('pending', 'ready')).toBeNull()
          for (const status of ORDER_STATUSES) {
               if (columnOf(status) === null) {
                    for (const to of ['preparing', 'ready', 'served', 'cancelled'] as const) {
                         expect(kitchenSteps(status, to)).toBeNull()
                    }
               }
          }
     })

     it('shows the timer as m:ss, or h:mm:ss after an hour', () => {
          expect(ticketClock(42_000)).toBe('0:42')
          expect(ticketClock(18 * 60_000 + 20_000)).toBe('18:20')
          expect(ticketClock(3_909_000)).toBe('1:05:09')
          expect(ticketClock(-5_000)).toBe('0:00')
     })

     it('is overdue after 15 min, except once ready', () => {
          expect(isOverdue('new', 14 * 60_000 + 59_000)).toBe(false)
          expect(isOverdue('new', 15 * 60_000)).toBe(true)
          expect(isOverdue('preparing', 20 * 60_000)).toBe(true)
          expect(isOverdue('ready', 60 * 60_000)).toBe(false)
     })
})

describe('usesKitchen', () => {
     it('on unless the branch switched it off (counter service)', () => {
          expect(usesKitchen({ kitchenDisplay: true })).toBe(true)
          expect(usesKitchen({ kitchenDisplay: null })).toBe(true)
          expect(usesKitchen({})).toBe(true)
          expect(usesKitchen({ kitchenDisplay: false })).toBe(false)
     })
})

describe('usesPosTables', () => {
     it('is on unless the branch switched it off', () => {
          expect(usesPosTables({ posTables: true })).toBe(true)
          expect(usesPosTables({ posTables: null })).toBe(true)
          expect(usesPosTables({})).toBe(true)
          expect(usesPosTables({ posTables: false })).toBe(false)
     })
})

describe('taxesFor', () => {
     const taxes = { vatPercent: 10, serviceChargePercent: 5 }
     it('takes the service charge off a takeaway only', () => {
          expect(taxesFor(taxes, 'takeaway').serviceChargePercent).toBe(0)
          expect(taxesFor(taxes, 'dine_in')).toEqual(taxes)
     })
})

describe('guestsPayFirst', () => {
     it('off unless the branch switched it on: guests pay at the end (the guide’s flow)', () => {
          expect(guestsPayFirst({})).toBe(false)
          expect(guestsPayFirst({ guestPayFirst: null })).toBe(false)
          expect(guestsPayFirst({ guestPayFirst: false })).toBe(false)
          expect(guestsPayFirst({ guestPayFirst: true })).toBe(true)
     })
})

describe('kitchen tickets on paper', () => {
     it('prints by itself only when switched on', () => {
          expect(autoPrintsKitchen({})).toBe(false)
          expect(autoPrintsKitchen({ autoPrintKitchen: true })).toBe(true)
     })

     it('prints the orders the kitchen gets: not cancelled, paid first only once paid', () => {
          const order = { status: 'pending', payFirst: false, paidAt: null }
          expect(forKitchenTicket(order)).toBe(true)
          expect(forKitchenTicket({ ...order, status: 'cancelled' })).toBe(false)
          expect(forKitchenTicket({ ...order, payFirst: true })).toBe(false)
          expect(
               forKitchenTicket({ ...order, payFirst: true, paidAt: '2026-12-17T08:00:00Z' }),
          ).toBe(true)
          // Made with no internet: its ticket printed then (by hand it still can)
          expect(forKitchenTicket({ ...order, offline: true })).toBe(false)
          expect(kitchenGets({ ...order, offline: true })).toBe(true)
          expect(kitchenGets({ ...order, payFirst: true })).toBe(false)
     })

     it('dates each ticket to print from when the kitchen got it', () => {
          const placedAt = '2026-12-18T08:00:00Z'
          const paidAt = '2026-12-18T08:05:00Z'
          expect(
               kitchenPrintItems([
                    { id: 1, status: 'pending', payFirst: false, paidAt: null, placedAt },
                    { id: 2, status: 'pending', payFirst: true, paidAt, placedAt },
                    { id: 3, status: 'pending', payFirst: true, paidAt: null, placedAt },
                    { id: 4, status: 'cancelled', payFirst: false, paidAt: null, placedAt },
               ]),
          ).toEqual([
               { id: 1, at: placedAt },
               { id: 2, at: paidAt },
          ])
     })
})
