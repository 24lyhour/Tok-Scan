import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { gatewaySchema } from './gateway.schema'

describe('gatewaySchema (console → Payment gateways)', () => {
     it('takes a merchant ID, an optional key, sandbox and bank details', () => {
          const result = validate(gatewaySchema, {
               merchantId: ' ec000123 ',
               apiKey: '',
               sandbox: 'true',
               bankTransfer: 'ABA 000 111 222 · TOK SCAN',
          })
          expect(result.ok).toBe(true)
          if (result.ok) {
               expect(result.data.merchantId).toBe('ec000123')
               expect(result.data.sandbox).toBe(true)
          }
     })
     it('refuses a merchant ID with spaces or symbols, and an empty one', () => {
          const bad = validate(gatewaySchema, { merchantId: 'ec 00/1' })
          expect(bad.ok ? null : bad.fieldErrors.merchantId).toBe('merchantInvalid')
          const empty = validate(gatewaySchema, { merchantId: '' })
          expect(empty.ok ? null : empty.fieldErrors.merchantId).toBe('required')
     })
     it('refuses bank details that are too long', () => {
          const result = validate(gatewaySchema, {
               merchantId: 'ec1',
               bankTransfer: 'x'.repeat(301),
          })
          expect(result.ok ? null : result.fieldErrors.bankTransfer).toBe('tooLong')
     })
})
