import { describe, expect, it } from 'vitest'

import { asMoneyTaken, moneyTaken } from './money-taken'

describe('moneyTaken', () => {
     it('adds up the payments per method, a split payment as one bill', () => {
          const taken = moneyTaken([
               { invoice: 1, method: 'khqr', amount: 10 },
               { invoice: 1, method: 'cash', amount: 5.5 },
               { invoice: 2, method: 'cash', amount: 20.1 },
               { invoice: 3, method: 'card', amount: 0.2 },
          ])
          expect(taken).toEqual({
               bills: 3,
               payments: 4,
               collected: 35.8,
               byMethod: [
                    { method: 'cash', total: 25.6, count: 2 },
                    { method: 'khqr', total: 10, count: 1 },
                    { method: 'card', total: 0.2, count: 1 },
               ],
               refunds: 0,
               refunded: 0,
               net: 35.8,
          })
     })
     it('takes off the refunds given back', () => {
          const taken = moneyTaken(
               [{ invoice: 1, method: 'cash', amount: 30 }],
               [
                    { method: 'cash', amount: 4.5 },
                    { method: 'khqr', amount: 1.1 },
               ],
          )
          expect(taken.refunds).toBe(2)
          expect(taken.refunded).toBe(5.6)
          expect(taken.net).toBe(24.4)
     })
     it('is all zero with nothing taken', () => {
          expect(moneyTaken([])).toEqual({
               bills: 0,
               payments: 0,
               collected: 0,
               byMethod: [],
               refunds: 0,
               refunded: 0,
               net: 0,
          })
     })
})

describe('asMoneyTaken', () => {
     it('reads a saved one back, and refuses anything else', () => {
          const saved = moneyTaken([{ invoice: 1, method: 'cash', amount: 3 }])
          expect(asMoneyTaken(JSON.parse(JSON.stringify(saved)))).toEqual(saved)
          expect(asMoneyTaken(null)).toBeNull()
          expect(asMoneyTaken({ bills: 1 })).toBeNull()
          expect(
               asMoneyTaken({ ...saved, byMethod: [{ method: 'gold', total: 1 }] })?.byMethod,
          ).toEqual([])
     })
})
