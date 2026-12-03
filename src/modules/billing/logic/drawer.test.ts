import { describe, expect, it } from 'vitest'

import { canPayOut, cashDifference, countedTotal, differenceKind, drawerTotals } from './drawer'

describe('drawerTotals', () => {
     it('float + cash sales + pay ins − pay outs, to the cent', () => {
          expect(
               drawerTotals(
                    50,
                    [11.55, 30.67, 0.1, 0.2],
                    [
                         { kind: 'in', amount: 20 },
                         { kind: 'out', amount: 4.5 },
                         { kind: 'out', amount: 0.25 },
                    ],
               ),
          ).toEqual({
               float: 50,
               cashSales: 42.52,
               payIns: 20,
               payOuts: 4.75,
               refunds: 0,
               expected: 107.77,
          })
     })

     it('cash refunds come out of the drawer', () => {
          expect(drawerTotals(50, [30], [], [10, 2.5]).expected).toBe(67.5)
     })

     it('a fresh drawer expects its float', () => {
          expect(drawerTotals(0, [], []).expected).toBe(0)
          expect(drawerTotals(100, [], []).expected).toBe(100)
     })
})

describe('closing count', () => {
     it('adds the Riel at the rate', () => {
          expect(countedTotal(100, 41_000, 4100)).toBe(110)
          expect(countedTotal(10, 10_000, 4100)).toBe(12.44)
          // No rate: Riel can't be counted
          expect(countedTotal(10, 10_000, 0)).toBe(10)
     })

     it('over, short or even', () => {
          expect(cashDifference(107.8, 107.77)).toBe(0.03)
          expect(cashDifference(100, 107.77)).toBe(-7.77)
          expect(differenceKind(0.03)).toBe('over')
          expect(differenceKind(-7.77)).toBe('short')
          expect(differenceKind(cashDifference(0.3, 0.1 + 0.2))).toBe('even')
     })

     it('never pays out more than the drawer holds', () => {
          expect(canPayOut(50, 50)).toBe(true)
          expect(canPayOut(50.01, 50)).toBe(false)
     })
})
