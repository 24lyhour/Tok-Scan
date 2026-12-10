import { describe, expect, it } from 'vitest'

import {
     abaAppLink,
     abaPageUrl,
     abaReqTime,
     isValidKhqr,
     khqrChecksum,
     paidInFull,
     purchaseFields,
     purchaseHashText,
     readCheck,
     readPurchase,
} from './aba'

const decode = (b64: string) => JSON.parse(Buffer.from(b64, 'base64').toString('utf8'))

describe('ABA PayWay purchase', () => {
     const fields = purchaseFields({
          reqTime: '20261208093000',
          merchantId: 'ec000002',
          tranId: 'TS23456789ABCD',
          amountUsd: 13,
          items: [{ name: 'Fish Amok', quantity: 3, price: 13 / 3 }],
          callbackUrl: 'https://tok-scan.store/payway/callback',
          minutes: 5,
          customFields: { branch: 'BKK1', table: 'T07' },
          returnUrl: 'https://tok-scan.store/r/mahob/t/T07/bill?k=abc&v=1.x',
     })

     it('sends USD, the KHQR + ABA Mobile option, base64 callback, items and custom fields', () => {
          expect(fields).toMatchObject({
               amount: '13.00',
               currency: 'USD',
               payment_option: 'abapay_khqr_deeplink',
               lifetime: '5',
          })
          expect(Buffer.from(fields.return_url, 'base64').toString()).toBe(
               'https://tok-scan.store/payway/callback',
          )
          expect(decode(fields.items)).toEqual([{ name: 'Fish Amok', quantity: 3, price: 4.33 }])
          expect(decode(fields.custom_fields)).toEqual({ branch: 'BKK1', table: 'T07' })
          // ABA's guideline: Base64 JSON with both schemes (tok-scan has no app: the bill's link)
          expect(decode(fields.return_deeplink)).toEqual({
               ios_scheme: 'https://tok-scan.store/r/mahob/t/T07/bill?k=abc&v=1.x',
               android_scheme: 'https://tok-scan.store/r/mahob/t/T07/bill?k=abc&v=1.x',
          })
          // ABA's payment page returns the guest to the same bill
          expect(fields.continue_success_url).toBe(
               'https://tok-scan.store/r/mahob/t/T07/bill?k=abc&v=1.x',
          )
     })

     it('signs the fields in ABA’s order (its PHP sample)', () => {
          expect(purchaseHashText(fields)).toBe(
               [
                    '20261208093000',
                    'ec000002',
                    'TS23456789ABCD',
                    '13.00',
                    fields.items,
                    'purchase',
                    'abapay_khqr_deeplink',
                    fields.return_url,
                    fields.continue_success_url,
                    fields.return_deeplink,
                    'USD',
                    fields.custom_fields,
                    '5',
               ].join(''),
          )
     })

     it('writes Khmer / Chinese names as ASCII JSON, like ABA’s PHP sample', () => {
          const khmer = purchaseFields({
               reqTime: '20261208093000',
               merchantId: 'ec000002',
               tranId: 'TS23456789ABCD',
               amountUsd: 2,
               items: [{ name: 'កាហ្វេ 咖啡', quantity: 1, price: 2 }],
               callbackUrl: 'https://tok-scan.store/payway/callback',
               minutes: 5,
               customFields: { branch: 'បឹងកេងកង', table: 'T07' },
          })
          const raw = (b64: string) => Buffer.from(b64, 'base64').toString('utf8')
          expect(raw(khmer.items)).toMatch(/^[\x20-\x7e]+$/)
          expect(raw(khmer.custom_fields)).toMatch(/^[\x20-\x7e]+$/)
          expect(decode(khmer.items)).toEqual([{ name: 'កាហ្វេ 咖啡', quantity: 1, price: 2 }])
          expect(decode(khmer.custom_fields)).toEqual({ branch: 'បឹងកេងកង', table: 'T07' })
     })

     it('writes the request time as UTC YYYYMMDDHHmmss', () => {
          expect(abaReqTime(new Date('2026-12-08T02:30:05Z'))).toBe('20261208023005')
     })
})

describe('ABA PayWay check transaction', () => {
     const approved = readCheck({
          data: {
               payment_status_code: 0,
               payment_amount: 13,
               payment_currency: 'USD',
               apv: '544415',
          },
     })

     it('is paid only when approved for the full amount in USD', () => {
          expect(paidInFull(approved, 13)).toBe(true)
          expect(paidInFull(approved, 14)).toBe(false)
          expect(paidInFull({ ...approved, currency: 'KHR' }, 13)).toBe(false)
          expect(paidInFull(readCheck({ data: { payment_status_code: 2 } }), 13)).toBe(false)
     })

     it('reads no data as unknown', () => {
          expect(readCheck({ status: { code: 'PTL02', message: 'Wrong hash' } }).status).toBe(
               'unknown',
          )
     })
})

describe('ABA QR page (checkout_qr_url)', () => {
     it('keeps only ABA’s own https pages', () => {
          expect(abaPageUrl('https://checkout-sandbox.payway.com.kh/abapay-qr/abc')).toBe(
               'https://checkout-sandbox.payway.com.kh/abapay-qr/abc',
          )
          expect(abaPageUrl('https://checkout.payway.com.kh/x')).toBe(
               'https://checkout.payway.com.kh/x',
          )
          expect(abaPageUrl('http://checkout.payway.com.kh/x')).toBeNull()
          expect(abaPageUrl('https://payway.com.kh.evil.example/x')).toBeNull()
          expect(abaPageUrl('javascript:alert(1)')).toBeNull()
          expect(abaPageUrl('')).toBeNull()
     })

     it('comes with the purchase answer', () => {
          const answer = readPurchase({
               qr_string: '000201',
               abapay_deeplink: 'abamobilebank://ababank.com?type=payway',
               checkout_qr_url: 'https://checkout-sandbox.payway.com.kh/qr/1',
          })
          expect(answer).toEqual({
               ok: true,
               qrString: '000201',
               deeplink: 'abamobilebank://ababank.com?type=payway',
               checkoutUrl: 'https://checkout-sandbox.payway.com.kh/qr/1',
          })
     })
})

describe('ABA app link (abapay_deeplink)', () => {
     // A KHQR with spaces (bank and shop names), as ABA makes it — its checksum computed here
     const body =
          '00020101021230510016abaakhppxxx@abaa0115111111111111111020' +
          '8ABA Bank5204599953038405404' +
          '6.705802KH5911Test Coffee6304'
     const khqr = body + khqrChecksum(body)
     const asAbaSends = `abamobilebank://ababank.com?type=payway&qrcode=${new URLSearchParams({ q: khqr }).toString().slice(2)}`

     it('checks a KHQR checksum (EMV CRC-16)', () => {
          expect(khqrChecksum('123456789')).toBe('29B1')
          expect(isValidKhqr(khqr)).toBe(true)
          expect(isValidKhqr(khqr.replace('ABA Bank', 'ABA+Bank'))).toBe(false)
     })

     it('rewrites the KHQR’s "+" spaces as %20, so ABA Mobile reads the real code', () => {
          expect(asAbaSends).toContain('ABA+Bank')
          const link = abaAppLink(asAbaSends)
          expect(link).toContain('ABA%20Bank')
          expect(link).not.toContain('+')
          // Read either way (as a URL, or as a form) → the same valid code
          const raw = link.split('qrcode=')[1]
          expect(decodeURIComponent(raw)).toBe(khqr)
          expect(new URL(link).searchParams.get('qrcode')).toBe(khqr)
          expect(link.startsWith('abamobilebank://ababank.com?type=payway&qrcode=')).toBe(true)
     })

     it('keeps a link it can’t check exactly as ABA sent it', () => {
          expect(abaAppLink('')).toBe('')
          expect(abaAppLink('abamobilebank://ababank.com?type=payway')).toBe(
               'abamobilebank://ababank.com?type=payway',
          )
          const odd = 'abamobilebank://ababank.com?type=payway&qrcode=NOT+A+KHQR'
          expect(abaAppLink(odd)).toBe(odd)
     })

     it('readPurchase keeps ABA’s link exactly as it came (fixed only when opened)', () => {
          const result = readPurchase({ qr_string: khqr, abapay_deeplink: asAbaSends })
          expect(result.ok && result.deeplink).toBe(asAbaSends)
     })
})
