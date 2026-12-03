import { describe, expect, it } from 'vitest'

import { ORDER_STATUSES } from '../collections/orders/constants'
import { columnOf, kitchenSteps } from './kitchen'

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
})
