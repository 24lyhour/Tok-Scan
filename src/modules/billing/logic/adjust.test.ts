import { describe, expect, it } from 'vitest'

import { discountPermission, needsPin } from './approval'
import { withDiscount } from './bill'
import { numberOf } from './numbers'
import { canRefund, refundableLeft, statusAfterRefund } from './refund'

describe('discount', () => {
     // Guide p.5 / p.14 worked example: 29.50 − 10% → service 5% → VAT 10% = $30.67
     const bill = { subtotal: 29.5, discount: 0, serviceCharge: 1.48, vat: 3.1, total: 34.08 }

     it('comes off the subtotal; service and VAT shrink by the same share', () => {
          expect(withDiscount(bill, 10)).toEqual({
               subtotal: 29.5,
               discount: 2.95,
               serviceCharge: 1.33,
               vat: 2.79,
               total: 30.67,
          })
     })

     it('0 % is no discount; 100 % leaves nothing', () => {
          expect(withDiscount(bill, 0)).toEqual(bill)
          expect(withDiscount(bill, 100).total).toBe(0)
     })

     it('up to 10 % by whoever takes payments, more needs a manager PIN', () => {
          expect(discountPermission(10)).toBe('applyDiscount')
          expect(discountPermission(10.5)).toBe('applyBigDiscount')
          expect(needsPin('applyDiscount')).toBe(false)
          expect(needsPin('applyBigDiscount')).toBe(true)
          expect(needsPin('voidPaidOrders')).toBe(true)
          expect(needsPin('issueRefunds')).toBe(true)
     })
})

describe('refund', () => {
     it('never more than what is left of the payment', () => {
          expect(refundableLeft(18.4, 0)).toBe(18.4)
          expect(refundableLeft(18.4, 10.1)).toBe(8.3)
          expect(refundableLeft(18.4, 20)).toBe(0)
          expect(canRefund(8.3, 8.3)).toBe(true)
          expect(canRefund(8.31, 8.3)).toBe(false)
          expect(canRefund(0, 8.3)).toBe(false)
     })

     it('all of it given back → Refunded', () => {
          expect(statusAfterRefund(18.4, 10)).toBe('paid')
          expect(statusAfterRefund(18.4, 18.4)).toBe('refunded')
          expect(statusAfterRefund(0.3, 0.1 + 0.2)).toBe('refunded')
     })

     it('a refund is its own ledger entry: RFD-…', () => {
          expect(numberOf('RFD', new Uint8Array(8))).toBe('RFD-22222222')
     })
})
