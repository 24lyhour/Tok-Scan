import { describe, expect, it } from 'vitest'

import { isLate, mostUrgent, needsStaff } from './urgency'

describe('urgency', () => {
     it('a new order beats ready food, which beats cooking; then the longest wait', () => {
          const orders = [
               { id: 1, status: 'preparing' as const, waitMinutes: 20 },
               { id: 2, status: 'ready' as const, waitMinutes: 3 },
               { id: 3, status: 'pending' as const, waitMinutes: 1 },
               { id: 4, status: 'pending' as const, waitMinutes: 4 },
          ]
          expect(mostUrgent(orders)?.id).toBe(4)
          expect(mostUrgent(orders.slice(0, 2))?.id).toBe(2)
     })
     it('served or finished orders need no one', () => {
          expect(mostUrgent([{ status: 'served' as const, waitMinutes: 30 }])).toBeNull()
          expect(needsStaff('cancelled')).toBe(false)
     })
     it('late after 15 minutes, except food already ready', () => {
          expect(isLate('pending', 16)).toBe(true)
          expect(isLate('preparing', 10)).toBe(false)
          expect(isLate('ready', 40)).toBe(false)
     })
})
