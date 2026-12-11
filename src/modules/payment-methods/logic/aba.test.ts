import { describe, expect, it } from 'vitest'

import {
     abaPageUrl,
     abaReqTime,
     paidInFull,
     purchaseFields,
     purchaseHashText,
     qrBody,
     qrFields,
     qrHashText,
     readCheck,
     readPurchase,
     readQr,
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
     it('is kept exactly as ABA returned it', () => {
          const link =
               'abamobilebank://ababank.com?type=payway&qrcode=000201%40x0208ABA+Bank6304ABCD'
          const result = readPurchase({ qr_string: '000201', abapay_deeplink: link })
          expect(result.ok && result.deeplink).toBe(link)
     })
})

describe('ABA web checkout (its JS plugin, ABA’s website guideline)', () => {
     const web = purchaseFields({
          reqTime: '20261210093000',
          merchantId: 'ec000002',
          tranId: 'TS23456789ABCD',
          amountUsd: 3.19,
          items: [{ name: 'Dessert', quantity: 1, price: 3.19 }],
          callbackUrl: 'https://tok-scan.store/payway/callback',
          minutes: 5,
          returnUrl: 'https://tok-scan.store/r/mahob/t/T07/bill?k=abc&v=1.x',
          paymentOption: 'abapay_khqr',
     })

     it('asks for abapay_khqr and returns the guest by continue_success_url, no app link', () => {
          expect(web.payment_option).toBe('abapay_khqr')
          expect(web.continue_success_url).toBe(
               'https://tok-scan.store/r/mahob/t/T07/bill?k=abc&v=1.x',
          )
          expect(web.return_deeplink).toBe('')
          expect(Buffer.from(web.return_url, 'base64').toString()).toBe(
               'https://tok-scan.store/payway/callback',
          )
     })

     it('signs the same fields in ABA’s order', () => {
          expect(purchaseHashText(web)).toContain('abapay_khqr' + web.return_url)
          expect(purchaseHashText(web)).not.toContain('abapay_khqr_deeplink')
     })
})

describe('ABA QR Payment API (generate-qr: POS, customer display, counter)', () => {
     const fields = qrFields({
          reqTime: '20261211093000',
          merchantId: 'ec000002',
          tranId: 'TS23456789ABCD',
          amountUsd: 6.5,
          items: [{ name: 'Fish Amok', quantity: 1, price: 6.5 }],
          callbackUrl: 'https://tok-scan.store/payway/callback',
          minutes: 5,
          customFields: { branch: 'BKK1', table: 'T07' },
     })

     it('asks for a KHQR in USD, base64 callback, items and custom fields, ABA’s template', () => {
          expect(fields).toMatchObject({
               amount: '6.5',
               currency: 'USD',
               payment_option: 'abapay_khqr',
               purchase_type: 'purchase',
               lifetime: '5',
               qr_image_template: 'template3_color',
               return_deeplink: '',
          })
          expect(Buffer.from(fields.callback_url, 'base64').toString()).toBe(
               'https://tok-scan.store/payway/callback',
          )
          expect(decode(fields.items)).toEqual([{ name: 'Fish Amok', quantity: 1, price: 6.5 }])
          expect(decode(fields.custom_fields)).toEqual({ branch: 'BKK1', table: 'T07' })
     })

     it('signs in the order ABA confirmed, ending with the template', () => {
          expect(qrHashText(fields)).toBe(
               [
                    '20261211093000',
                    'ec000002',
                    'TS23456789ABCD',
                    '6.5',
                    fields.items,
                    'purchase',
                    'abapay_khqr',
                    fields.callback_url,
                    'USD',
                    fields.custom_fields,
                    '5',
                    'template3_color',
               ].join(''),
          )
     })

     it('sends JSON with only the fields used, amount and lifetime as numbers, and the hash', () => {
          const body = qrBody(fields, 'HASH')
          expect(body).toMatchObject({ amount: 6.5, lifetime: 5, hash: 'HASH' })
          expect(body).not.toHaveProperty('first_name')
          expect(body).not.toHaveProperty('return_deeplink')
          expect(Object.values(body)).not.toContain(null)
     })

     it('never asks for less than ABA’s 3 minutes; a whole amount is a plain number', () => {
          const f = qrFields({ ...baseQr, minutes: 1, amountUsd: 13 })
          expect(f.lifetime).toBe('3')
          expect(f.amount).toBe('13')
     })

     it('reads the KHQR exactly as ABA returned it, or why not', () => {
          expect(
               readQr({
                    qrString: '00020101021230510016abaakhppxxx@abaa',
                    qrImage: 'data:image/png;base64,AAAA',
                    abapay_deeplink: 'abamobilebank://ababank.com?type=payway&qrcode=xyz',
                    status: { code: '0', message: 'Success.' },
               }),
          ).toEqual({
               ok: true,
               qrString: '00020101021230510016abaakhppxxx@abaa',
               deeplink: 'abamobilebank://ababank.com?type=payway&qrcode=xyz',
               checkoutUrl: null,
          })
          expect(readQr({ status: { code: '6', message: 'Wrong domain' } })).toEqual({
               ok: false,
               message: 'Wrong domain (6)',
          })
     })
})

const baseQr = {
     reqTime: '20261211093000',
     merchantId: 'ec000002',
     tranId: 'TS23456789ABCD',
     amountUsd: 1,
     items: [],
     callbackUrl: 'https://tok-scan.store/payway/callback',
     minutes: 5,
}
