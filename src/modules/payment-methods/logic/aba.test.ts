import { describe, expect, it } from 'vitest'

import { abaReqTime, paidInFull, purchaseFields, purchaseHashText, readCheck } from './aba'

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
                    'USD',
                    fields.custom_fields,
                    '5',
               ].join(''),
          )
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
