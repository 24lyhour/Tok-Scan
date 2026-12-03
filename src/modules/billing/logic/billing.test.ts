import { describe, expect, it } from 'vitest'

import {
     type BillOrder,
     billKeyOf,
     billLines,
     billTotals,
     cashChange,
     isBillable,
     payState,
     quickAmounts,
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
          expect(lines).toEqual([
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
          expect(cashChange(30.67, 50)).toBe(19.33)
          expect(cashChange(30.67, 30.67)).toBe(0)
          expect(cashChange(30.67, 30)).toBeNull()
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
