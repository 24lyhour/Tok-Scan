import { describe, expect, it } from 'vitest'

import { CHECKOUT_PAYMENT_LIMITS } from '../collections/checkout-payments/constants'
import { validate } from './checkout-payment.errors'
import { checkoutPaymentSchema } from './checkout-payment.schema'

describe('checkout payment form', () => {
     it('accepts a name (trimmed)', () => {
          const result = validate(checkoutPaymentSchema, { name: '  Hello   world ' })
          expect(result.ok && result.data.name).toBe('Hello world')
     })
     it('needs a name, not too long', () => {
          expect(validate(checkoutPaymentSchema, { name: ' ' })).toEqual({
               ok: false,
               fieldErrors: { name: 'required' },
          })
          expect(
               validate(checkoutPaymentSchema, {
                    name: 'x'.repeat(CHECKOUT_PAYMENT_LIMITS.name + 1),
               }),
          ).toEqual({ ok: false, fieldErrors: { name: 'tooLong' } })
     })
})
