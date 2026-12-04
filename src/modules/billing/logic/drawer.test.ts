import { describe, expect, it } from 'vitest'

import {
     canPayOut,
     cashDifference,
     cashFlowOf,
     changeOf,
     differenceKind,
     drawerTotals,
} from './drawer'

describe('drawerTotals', () => {
     const usd = (...values: number[]) => values.map((v) => ({ usd: v, khr: 0 }))

     it('float + cash sales + pay ins − pay outs, to the cent', () => {
          const totals = drawerTotals({
               float: 50,
               sales: usd(11.55, 30.67, 0.1, 0.2),
               movements: [
                    { kind: 'in', amount: 20 },
                    { kind: 'out', amount: 4.5 },
                    { kind: 'out', amount: 0.25, currency: 'USD' },
               ],
          })
          expect(totals).toMatchObject({
               float: 50,
               cashSales: 42.52,
               payIns: 20,
               payOuts: 4.75,
               refunds: 0,
               expected: 107.77,
          })
          expect(totals.khr.expected).toBe(0)
     })

     it('keeps Riel apart: its float, Riel taken less Riel given back, Riel pay ins / outs', () => {
          const totals = drawerTotals({
               float: 20,
               floatKhr: 40_000,
               sales: [
                    { usd: 10, khr: 0 },
                    { usd: -4, khr: 20_000 },
                    { usd: 6, khr: -2_300 },
               ],
               movements: [
                    { kind: 'in', amount: 10_000, currency: 'KHR' },
                    { kind: 'out', amount: 5_000, currency: 'KHR' },
                    { kind: 'out', amount: 1 },
               ],
          })
          expect(totals.expected).toBe(31)
          expect(totals.khr).toEqual({
               float: 40_000,
               cashSales: 17_700,
               changeGiven: 0,
               payIns: 10_000,
               payOuts: 5_000,
               refunds: 0,
               expected: 62_700,
          })
     })

     it('change given: per currency, shown only (cash sales already net of it)', () => {
          const totals = drawerTotals({
               float: 10,
               floatKhr: 5_000,
               sales: [
                    { usd: 15.44, khr: 0 },
                    { usd: 16, khr: -2_300 },
               ],
               movements: [],
               change: [changeOf({ change: 4.56 }), changeOf({ change: 4, changeKhr: 2_300 })],
          })
          expect(totals).toMatchObject({ changeGiven: 8.56, expected: 41.44 })
          expect(totals.khr).toMatchObject({ changeGiven: 2_300, expected: 2_700 })
     })

     it('cash refunds come out of the dollars', () => {
          const totals = drawerTotals({
               float: 50,
               sales: usd(30),
               movements: [],
               refunds: [10, 2.5],
          })
          expect(totals.expected).toBe(67.5)
          expect(totals.khr.expected).toBe(0)
     })

     it('a fresh drawer expects its float', () => {
          expect(drawerTotals({ float: 0, sales: [], movements: [] }).expected).toBe(0)
          expect(
               drawerTotals({ float: 100, floatKhr: 8_000, sales: [], movements: [] }),
          ).toMatchObject({
               expected: 100,
               khr: { expected: 8_000 },
          })
     })
})

describe('cashFlowOf', () => {
     it('dollars and Riel in, less the change in each', () => {
          expect(
               cashFlowOf({
                    amount: 15.44,
                    received: 0,
                    change: 0,
                    receivedKhr: 65_000,
                    changeKhr: 1_700,
               }),
          ).toEqual({ usd: 0, khr: 63_300 })
          expect(cashFlowOf({ amount: 15.44, received: 20, change: 4, changeKhr: 2_300 })).toEqual({
               usd: 16,
               khr: -2_300,
          })
     })

     it('rows from before Riel: received less change, or the amount', () => {
          expect(cashFlowOf({ amount: 15.44, received: 20, change: 4.56 })).toEqual({
               usd: 15.44,
               khr: 0,
          })
          expect(cashFlowOf({ amount: 15.44 })).toEqual({ usd: 15.44, khr: 0 })
     })
})

describe('closing count', () => {
     it('over, short or even — per currency', () => {
          expect(cashDifference(107.8, 107.77)).toBe(0.03)
          expect(cashDifference(100, 107.77)).toBe(-7.77)
          expect(cashDifference(41_000, 41_000, 'KHR')).toBe(0)
          expect(cashDifference(40_500, 41_000, 'KHR')).toBe(-500)
          expect(differenceKind(0.03)).toBe('over')
          expect(differenceKind(-7.77)).toBe('short')
          expect(differenceKind(cashDifference(0.3, 0.1 + 0.2))).toBe('even')
     })

     it('never pays out more than the drawer holds', () => {
          expect(canPayOut(50, 50)).toBe(true)
          expect(canPayOut(50.01, 50)).toBe(false)
     })
})
