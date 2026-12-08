import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { abaPaywaySchema } from './payment-method.schema'

describe('ABA PayWay settings form', () => {
     it('accepts a merchant ID and keeps an empty key as "keep the saved one"', () => {
          const result = validate(abaPaywaySchema, {
               merchantId: ' ec000002 ',
               apiKey: '',
               sandbox: 'on',
          })
          expect(result).toEqual({
               ok: true,
               data: { merchantId: 'ec000002', apiKey: '', sandbox: true },
          })
     })

     it('refuses an empty or odd merchant ID', () => {
          expect(validate(abaPaywaySchema, { merchantId: '' })).toMatchObject({
               ok: false,
               fieldErrors: { merchantId: 'required' },
          })
          expect(validate(abaPaywaySchema, { merchantId: 'ec 0002;' })).toMatchObject({
               ok: false,
               fieldErrors: { merchantId: 'merchantInvalid' },
          })
     })
})
