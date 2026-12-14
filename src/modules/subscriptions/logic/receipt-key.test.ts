import { describe, expect, it } from 'vitest'

import { isReceiptKey, receiptKey } from './receipt-key'

describe('plan receipt share key', () => {
     const invoice = { id: 19, number: 'TS-2612-0019' }

     it('opens only that invoice, with that secret', () => {
          const key = receiptKey('secret-a', invoice)
          expect(key).toMatch(/^[A-Za-z0-9_-]{32}$/)
          expect(isReceiptKey('secret-a', invoice, key)).toBe(true)
          // Another invoice, another secret, or a changed key: refused
          expect(isReceiptKey('secret-a', { id: 20, number: 'TS-2612-0020' }, key)).toBe(false)
          expect(isReceiptKey('secret-a', { ...invoice, id: 18 }, key)).toBe(false)
          expect(isReceiptKey('secret-b', invoice, key)).toBe(false)
          expect(isReceiptKey('secret-a', invoice, `${key.slice(0, -1)}x`)).toBe(false)
          expect(isReceiptKey('secret-a', invoice, '')).toBe(false)
     })
})
