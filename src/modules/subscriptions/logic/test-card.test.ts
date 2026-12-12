import { describe, expect, it } from 'vitest'

import {
     cardType,
     checkTestCard,
     expiryValid,
     groupCardNumber,
     luhnValid,
     TEST_CARD_DECLINED,
} from './test-card'

describe('the fake bank’s test card', () => {
     it('numbers: Luhn and the scheme', () => {
          expect(luhnValid('4242424242424242')).toBe(true)
          expect(luhnValid(TEST_CARD_DECLINED)).toBe(true)
          expect(luhnValid('4242424242424241')).toBe(false)
          expect(cardType('4242424242424242')).toBe('Visa')
          expect(cardType('5555555555554444')).toBe('Mastercard')
          expect(cardType('6250941006528599')).toBe('UnionPay')
          expect(cardType('3530111333300000')).toBe('JCB')
          expect(groupCardNumber('4242-4242 42424242')).toBe('4242 4242 4242 4242')
     })
     it('expiry: MM/YY, this month or later', () => {
          const now = new Date('2026-12-12T10:00:00Z')
          expect(expiryValid('12/26', now)).toBe(true)
          expect(expiryValid('11/26', now)).toBe(false)
          expect(expiryValid('13/30', now)).toBe(false)
          expect(expiryValid('1230', now)).toBe(false)
     })
     it('every field checked', () => {
          const now = new Date('2026-12-12T10:00:00Z')
          expect(
               checkTestCard(
                    { number: '4242 4242 4242 4242', expiry: '12/30', cvv: '123', name: 'A B' },
                    now,
               ),
          ).toEqual({})
          expect(checkTestCard({ number: '1234', expiry: '', cvv: '1', name: ' ' }, now)).toEqual({
               number: 'number',
               expiry: 'expiry',
               cvv: 'cvv',
               name: 'name',
          })
     })
})
