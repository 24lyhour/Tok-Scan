import { describe, expect, it } from 'vitest'

import { purchaseFields } from './aba'
import {
     abaCtid,
     chargeBody,
     chargeFields,
     chargeHashText,
     isAbaCtid,
     laterFlag,
     linkAccountFields,
     linkAccountHashText,
     linkCardFields,
     linkCardHashText,
     linkRequestId,
     readCredential,
     readLinkAccount,
     removeHashText,
     subscriptionFields,
     subscriptionHashText,
     tokenDetailsHashText,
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

describe('Link card / Link account / Get token details', () => {
     const base = {
          requestId: 'tsl7xabc',
          requestTime: '20261212120000',
          merchantId: 'tokscan',
          ctid: 'tsorg0007',
          callbackUrl: 'https://tok-scan.store/payway/plan-callback',
     }
     it('link card: flexible flag, USD, base64 URLs, signed in ABA’s order', () => {
          const f = linkCardFields({
               ...base,
               continueUrl: 'https://tok-scan.store/settings/billing?linked=1',
          })
          expect(f.token_flag).toBe('CITI_FLEX')
          expect(f.currency).toBe('USD')
          expect(Buffer.from(f.callback_url, 'base64').toString()).toBe(base.callbackUrl)
          expect(linkCardHashText(f)).toBe(
               'tokscan' +
                    '20261212120000' +
                    'tsorg0007' +
                    f.callback_url +
                    'tsl7xabc' +
                    'CITI_FLEX' +
                    'USD' +
                    f.continue_success_url,
          )
     })
     it('link account: return deeplink as base64 JSON, signed in ABA’s order', () => {
          const f = linkAccountFields({
               ...base,
               returnUrl: 'https://tok-scan.store/settings/billing',
          })
          expect(JSON.parse(Buffer.from(f.return_deeplink, 'base64').toString())).toEqual({
               ios_scheme: 'https://tok-scan.store/settings/billing',
               android_scheme: 'https://tok-scan.store/settings/billing',
          })
          expect(linkAccountHashText(f)).toBe(
               'tokscan' +
                    '20261212120000' +
                    'tsorg0007' +
                    f.return_deeplink +
                    f.callback_url +
                    'tsl7xabc' +
                    'CITI_FLEX' +
                    'USD',
          )
     })
     it('reads ABA’s answer: QR, ABA Mobile link and when they expire', () => {
          const now = new Date('2026-12-12T12:00:00Z')
          const expireIn = Math.floor(now.getTime() / 1000) + 600
          expect(
               readLinkAccount(
                    {
                         status: { code: '00', message: 'Success' },
                         data: {
                              deeplink: 'abamobilebank://x',
                              qr_string: 'QR',
                              expire_in: expireIn,
                         },
                    },
                    now,
               ),
          ).toEqual({
               qrString: 'QR',
               deeplink: 'abamobilebank://x',
               expiresAt: new Date(expireIn * 1000).toISOString(),
          })
          // No (or a past) expire_in: ABA's 10 minutes
          expect(readLinkAccount({ data: { qr_string: 'QR' } }, now)?.expiresAt).toBe(
               '2026-12-12T12:10:00.000Z',
          )
          expect(readLinkAccount({ status: { code: '1' } }, now)).toBeNull()
     })
     it('linked tokens are charged as unscheduled (MITU_FLEX), saved-with-payment as MITR_FIX', () => {
          expect(laterFlag('subscription')).toBe('MITR_FIX')
          expect(laterFlag('linkCard')).toBe('MITU_FLEX')
          expect(laterFlag('linkAccount')).toBe('MITU_FLEX')
     })
     it('request ids: 5–24 letters / digits', () => {
          const id = linkRequestId(123456, new Date('2026-12-12T12:00:00Z'))
          expect(id).toMatch(/^[A-Za-z0-9]{5,24}$/)
          expect(
               tokenDetailsHashText({ merchant_id: 'm', request_time: 't', request_id: id }),
          ).toBe(`mt${id}`)
     })
})
