import { describe, expect, it } from 'vitest'

import {
     type BillOrder,
     billKeyOf,
     billLines,
     billTotals,
     cashChange,
     defaultChangeMode,
     isBillable,
     payState,
     quickAmounts,
     quickRiel,
     splitChange,
     splitRemaining,
     visitPaysFirst,
     equalShare,
} from './bill'
import {
     invoiceMonth,
     invoiceNumber,
     invoicePrefix,
     nextInvoiceSequence,
     transactionNumber,
} from './numbers'

const order = (id: number, items: BillOrder['items'], total: number): BillOrder => ({
     id,
     number: `ORD-261203-${String(id).padStart(4, '0')}`,
     status: 'served',
     items,
     subtotal: items.reduce((s, i) => s + i.lineTotal, 0),
     serviceCharge: 0,
     vat: 0,
     total,
})

describe('bill', () => {
     it('is paid only when nothing is waiting, cooking or ready, and something was served', () => {
          expect(payState(['served', 'cancelled'], 1)).toBe('ok')
          expect(payState(['served', 'ready'], 1)).toBe('inProgress')
          expect(payState(['served', 'pending'], 1)).toBe('inProgress')
          expect(payState(['cancelled'], 0)).toBe('empty')
          expect(payState(['completed'], 0)).toBe('empty')
     })

     it('an order with no table pays first: while it is still waiting or cooking', () => {
          expect(payState(['pending'], 1, true)).toBe('ok')
          expect(payState(['preparing', 'served'], 2, true)).toBe('ok')
          // Paid already, still cooking: nothing to pay, not closable yet
          expect(payState(['preparing'], 0, true)).toBe('inProgress')
          expect(isBillable('pending', true)).toBe(true)
          expect(isBillable('pending', false)).toBe(false)
          expect(isBillable('cancelled', true)).toBe(false)
          expect(isBillable('served', false)).toBe(true)
     })

     it('merges the same dish with the same choices across orders, with the orders it came from', () => {
          const lines = billLines([
               order(1, [{ name: 'Fish Amok', options: [], quantity: 2, lineTotal: 13 }], 13),
               order(
                    2,
                    [
                         { name: 'Fish Amok', options: [], quantity: 1, lineTotal: 6.5 },
                         {
                              name: 'Iced Coffee',
                              options: ['Less sugar'],
                              quantity: 1,
                              lineTotal: 2,
                         },
                         { name: 'Iced Coffee', options: [], quantity: 1, lineTotal: 2 },
                    ],
                    10.5,
               ),
          ])
          expect(lines[0]!.parts).toEqual([
               { order: 1, item: 0, quantity: 2, status: 'served' },
               { order: 2, item: 0, quantity: 1, status: 'served' },
          ])
          expect(lines).toMatchObject([
               {
                    name: 'Fish Amok',
                    options: [],
                    orders: ['0001', '0002'],
                    quantity: 3,
                    unitPrice: 6.5,
                    amount: 19.5,
               },
               {
                    name: 'Iced Coffee',
                    options: ['Less sugar'],
                    orders: ['0002'],
                    quantity: 1,
                    unitPrice: 2,
                    amount: 2,
               },
               {
                    name: 'Iced Coffee',
                    options: [],
                    orders: ['0002'],
                    quantity: 1,
                    unitPrice: 2,
                    amount: 2,
               },
          ])
     })

     it('totals are the sum of the orders’ own totals, to the cent', () => {
          const a = {
               ...order(1, [], 0),
               subtotal: 19.5,
               serviceCharge: 0.98,
               vat: 2.05,
               total: 22.53,
          }
          const b = {
               ...order(2, [], 0),
               subtotal: 0.1,
               serviceCharge: 0.01,
               vat: 0.01,
               total: 0.12,
          }
          expect(billTotals([a, b])).toEqual({
               subtotal: 19.6,
               discount: 0,
               serviceCharge: 0.99,
               vat: 2.06,
               total: 22.65,
          })
     })

     it('gives change, or none when too little was received', () => {
          expect(cashChange(30.67, { usd: 50, khr: 0 }, 4100)).toBe(19.33)
          expect(cashChange(30.67, { usd: 30.67, khr: 0 }, 4100)).toBe(0)
          expect(cashChange(30.67, { usd: 30, khr: 0 }, 4100)).toBeNull()
     })

     it('counts Riel at the rate, ៛50 rounding short is even', () => {
          // $30 + ៛2,700 ≈ $30.66: short by ៛47 → even
          expect(cashChange(30.67, { usd: 30, khr: 2_700 }, 4100)).toBe(0)
          expect(cashChange(30.67, { usd: 30, khr: 2_600 }, 4100)).toBeNull()
          // All in Riel: ៛125,700 for $30.67 (= ៛125,747)
          expect(cashChange(30.67, { usd: 0, khr: 125_700 }, 4100)).toBe(0)
          // ៛47,400 for $11.55 (= ៛47,355): over by ៛45 → even, not $0.01
          expect(cashChange(11.55, { usd: 0, khr: 47_400 }, 4100)).toBe(0)
          expect(cashChange(30.67, { usd: 0, khr: 200_000 }, 4100)).toBe(18.11)
          // No rate: Riel isn't counted
          expect(cashChange(10, { usd: 5, khr: 41_000 }, 0)).toBeNull()
     })

     it('splits the change into notes', () => {
          expect(splitChange(4.56, 4100, 'mixed')).toEqual({ usd: 4, khr: 2_300 })
          expect(splitChange(4.56, 4100, 'usd')).toEqual({ usd: 4.56, khr: 0 })
          expect(splitChange(4.56, 4100, 'khr')).toEqual({ usd: 0, khr: 18_700 })
          expect(splitChange(5, 4100, 'mixed')).toEqual({ usd: 5, khr: 0 })
          expect(splitChange(4.56, 0, 'khr')).toEqual({ usd: 4.56, khr: 0 })
          expect(splitChange(0, 4100, 'khr')).toEqual({ usd: 0, khr: 0 })
     })

     it('starts with dollars + Riel when the drawer has the Riel', () => {
          expect(defaultChangeMode(4.56, 4100, 10_000)).toBe('mixed')
          expect(defaultChangeMode(4.56, 4100, 1_000)).toBe('usd')
          expect(defaultChangeMode(4.56, 0, 10_000)).toBe('usd')
     })

     it('quick Riel amounts', () => {
          expect(quickRiel(22.53, 4100)).toEqual([92_400, 95_000, 100_000, 200_000])
          expect(quickRiel(22.53, 0)).toEqual([])
     })

     it('offers the exact total and the next round amounts', () => {
          expect(quickAmounts(22.53)).toEqual([22.53, 25, 30, 40, 50])
          expect(quickAmounts(20)).toEqual([20, 25, 30, 40, 50])
          expect(quickAmounts(180)).toEqual([180, 185, 190, 200])
     })

     it('keys the billed orders the same whatever their order', () => {
          expect(billKeyOf([12, 3, 7])).toBe('3,7,12')
     })
})

describe('numbers', () => {
     it('invoice: restaurant code + month (Phnom Penh) + running number', () => {
          // 30 Nov 2026 20:00 UTC = 1 Dec 03:00 in Phnom Penh
          expect(invoiceMonth(new Date('2026-11-30T20:00:00Z'))).toBe('2612')
          const prefix = invoicePrefix('mhb', '2611')
          expect(prefix).toBe('INV-MHB-2611-')
          expect(invoiceNumber(prefix, 482)).toBe('INV-MHB-2611-00482')
          expect(nextInvoiceSequence(['INV-MHB-2611-00481', 'INV-MHB-2610-00999'], prefix)).toBe(
               482,
          )
          expect(nextInvoiceSequence([], prefix)).toBe(1)
     })

     it('transaction: TXN- and 8 easy-to-read characters', () => {
          const n = transactionNumber(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 31]))
          expect(n).toBe('TXN-2345678Z')
          expect(transactionNumber(crypto.getRandomValues(new Uint8Array(8)))).toMatch(
               /^TXN-[2-9A-HJ-NP-Z]{8}$/,
          )
     })
})

describe('splitRemaining', () => {
     it('is what is left after the parts', () => {
          expect(splitRemaining(30, [])).toBe(30)
          expect(splitRemaining(30, [{ amount: 10 }])).toBe(20)
          expect(splitRemaining(83.16, [{ amount: 40 }, { amount: 20.1 }])).toBe(23.06)
     })
     it('refuses parts of 0 or less, or paying the whole bill', () => {
          expect(splitRemaining(30, [{ amount: 0 }])).toBeNull()
          expect(splitRemaining(30, [{ amount: -5 }])).toBeNull()
          expect(splitRemaining(30, [{ amount: 30 }])).toBeNull()
          expect(splitRemaining(30, [{ amount: 20 }, { amount: 15 }])).toBeNull()
     })
})

describe('equalShare', () => {
     it('gives each guest the same, the cents left on the last payment', () => {
          expect(equalShare(10, 2)).toBe(5)
          expect(equalShare(10, 3)).toBe(3.33)
          expect(splitRemaining(10, [{ amount: 3.33 }, { amount: 3.33 }])).toBe(3.34)
          expect(equalShare(83.16, 4)).toBe(20.79)
          expect(equalShare(0.05, 4)).toBe(0.01)
     })
     it('is 0 when it cannot be split', () => {
          expect(equalShare(10, 1)).toBe(0)
          expect(equalShare(0, 3)).toBe(0)
          expect(equalShare(10, 2.5)).toBe(0)
     })
})

describe('visitPaysFirst', () => {
     const guestPaid = { id: 1, status: 'completed' as const, payFirst: true }
     const guestCooking = { id: 1, status: 'preparing' as const, payFirst: true }
     const staffAdded = { id: 2, status: 'preparing' as const, payFirst: false }

     it('with no table, always', () => {
          expect(visitPaysFirst(true, [staffAdded], new Set())).toBe(true)
     })
     it("a guest's pay-first order not paid yet: pays first", () => {
          expect(visitPaysFirst(false, [guestCooking, staffAdded], new Set())).toBe(true)
     })
     it('the guest paid; staff added a dish: billed the usual way (once served)', () => {
          expect(visitPaysFirst(false, [guestPaid, staffAdded], new Set([1]))).toBe(false)
          expect(visitPaysFirst(false, [guestCooking, staffAdded], new Set([1]))).toBe(false)
     })
     it('paid and still cooking, nothing else: still pay first ("Paid · in the kitchen")', () => {
          expect(visitPaysFirst(false, [guestCooking], new Set([1]))).toBe(true)
     })
     it('a table with only staff orders: never', () => {
          expect(visitPaysFirst(false, [staffAdded], new Set())).toBe(false)
     })
})
