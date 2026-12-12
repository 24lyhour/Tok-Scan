import { describe, expect, it } from 'vitest'

import { purchaseFields } from './aba'
import {
     abaCtid,
     chargeBody,
     chargeFields,
     chargeHashText,
     isAbaCtid,
     readCredential,
     removeHashText,
     subscriptionFields,
     subscriptionHashText,
} from './aba-cof'

describe('abaCtid', () => {
     it('5–24 letters and digits, one per restaurant', () => {
          expect(abaCtid(7)).toBe('tsorg0007')
          expect(abaCtid(123456)).toBe('tsorg123456')
          expect(isAbaCtid(abaCtid(7))).toBe(true)
          expect(isAbaCtid('ab-12')).toBe(false)
          expect(isAbaCtid('abcd')).toBe(false)
     })
})

describe('subscriptionFields', () => {
     const purchase = purchaseFields({
          reqTime: '20261212100000',
          merchantId: 'tokscan',
          tranId: 'TSABC',
          amountUsd: 49,
          items: [],
          callbackUrl: 'https://tok-scan.store/payway/plan-callback',
          minutes: 5,
          paymentOption: 'cards',
     })
     const fields = subscriptionFields(purchase, { ctid: 'tsorg0007', option: 'cards' })
     it('adds ctid, CITR_FIX and 1M; no Google Pay token', () => {
          expect(fields).toMatchObject({
               ctid: 'tsorg0007',
               token_flag: 'CITR_FIX',
               frequency: '1M',
               payment_option: 'cards',
          })
          expect('google_pay_token' in fields).toBe(false)
     })
     it('signs ctid after shipping and the flags last', () => {
          const text = subscriptionHashText(fields)
          expect(text.startsWith('20261212100000tokscanTSABC49.00')).toBe(true)
          expect(text.endsWith('CITR_FIX1M')).toBe(true)
          expect(text).toContain('49.00tsorg0007purchasecards')
     })
})

describe('charge (MITR_FIX)', () => {
     const fields = chargeFields({
          requestTime: '20261228171000',
          merchantId: 'tokscan',
          tranId: 'TSNEXT',
          amountUsd: 49,
          ctid: 'tsorg0007',
          pwt: 'PWT1',
          callbackUrl: 'https://tok-scan.store/payway/plan-callback',
     })
     it('signs in ABA’s order, the amount as a number in the body', () => {
          const cb = Buffer.from('https://tok-scan.store/payway/plan-callback').toString('base64')
          expect(chargeHashText(fields)).toBe(
               `20261228171000tokscanTSNEXT49.00USDtsorg0007PWT1purchase${cb}MITR_FIX`,
          )
          const body = chargeBody(fields, 'H')
          expect(body).toMatchObject({ amount: 49, token_flag: 'MITR_FIX', hash: 'H' })
          expect('items' in body).toBe(false)
     })
     it('remove-token signs merchant · ctid · time · pwt', () => {
          expect(removeHashText('m', 'tsorg0007', '20261212', 'p')).toBe('mtsorg000720261212p')
     })
})

describe('readCredential', () => {
     it('reads ABA’s payment_credential', () => {
          expect(
               readCredential({
                    tran_id: 'TSABC',
                    payment_credential: {
                         ctid: 'tsorg0007',
                         pwt: 'PWT1',
                         source_of_fund: '411111xxxxxx4242',
                         type: 'Visa',
                         status: 1,
                         expired_at: '2029-01-31',
                    },
               }),
          ).toEqual({
               ctid: 'tsorg0007',
               pwt: 'PWT1',
               status: 'active',
               type: 'Visa',
               last4: '4242',
               expiresAt: '2029-01-31T00:00:00.000Z',
               tranId: 'TSABC',
          })
     })
     it('null for anything else', () => {
          expect(readCredential({ tran_id: 'TSABC', status: 0 })).toBeNull()
          expect(readCredential({ payment_credential: { ctid: 'x', pwt: 'p' } })).toBeNull()
          expect(readCredential('nope')).toBeNull()
     })
})
