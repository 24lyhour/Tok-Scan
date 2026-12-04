import { describe, expect, it } from 'vitest'

import type { BillPart } from './bill'
import { isStarted, maxQuantity, partsKey, planLine } from './edit-bill'

const part = (order: number, quantity: number, status: BillPart['status']): BillPart => ({
     order,
     item: 0,
     quantity,
     status,
})

describe('edit bill', () => {
     it('counts cooking or served dishes as started, never a sale paid first', () => {
          expect(isStarted('pending', false)).toBe(false)
          expect(isStarted('confirmed', false)).toBe(false)
          expect(isStarted('preparing', false)).toBe(true)
          expect(isStarted('served', false)).toBe(true)
          expect(isStarted('served', true)).toBe(false)
     })

     it('takes off dishes not started first, newest first, and says when a started one goes', () => {
          const parts = [part(1, 2, 'preparing'), part(2, 1, 'pending'), part(3, 1, 'pending')]
          expect(planLine(parts, 2, false)).toEqual({
               changes: [
                    { order: 3, item: 0, quantity: 0 },
                    { order: 2, item: 0, quantity: 0 },
               ],
               started: false,
          })
          expect(planLine(parts, 1, false)).toEqual({
               changes: [
                    { order: 3, item: 0, quantity: 0 },
                    { order: 2, item: 0, quantity: 0 },
                    { order: 1, item: 0, quantity: 1 },
               ],
               started: true,
          })
          expect(planLine(parts, 4, false)).toEqual({ changes: [], started: false })
     })

     it('adds more only to the newest order not started', () => {
          const parts = [part(1, 1, 'pending'), part(2, 2, 'served')]
          expect(planLine(parts, 5, false)).toEqual({
               changes: [{ order: 1, item: 0, quantity: 3 }],
               started: false,
          })
          expect(maxQuantity([part(1, 2, 'served')], false)).toBe(2)
          expect(planLine([part(1, 2, 'served')], 3, false)).toBeNull()
          expect(planLine(parts, -1, false)).toBeNull()
     })

     it('keys a line by its items and quantities', () => {
          expect(partsKey([part(1, 2, 'served'), { ...part(4, 1, 'pending'), item: 3 }])).toBe(
               '1:0:2,4:3:1',
          )
     })
})
