import { describe, expect, it } from 'vitest'

import { STOCK_LOCATION_LIMITS } from '../collections/stock-locations/constants'
import { validate } from './stock-location.errors'
import { stockLocationSchema } from './stock-location.schema'

describe('stock location form', () => {
     it('accepts a name (trimmed), a kind and the sales switch', () => {
          const result = validate(stockLocationSchema, {
               name: '  Cold   room ',
               kind: 'store',
               salesDefault: 'on',
          })
          expect(result.ok && result.data).toEqual({
               name: 'Cold room',
               kind: 'store',
               salesDefault: true,
          })
     })

     it('the sales switch is off when not sent', () => {
          const result = validate(stockLocationSchema, { name: 'Bar', kind: 'bar' })
          expect(result.ok && result.data.salesDefault).toBe(false)
     })

     it('needs a name, not too long, and a known kind', () => {
          expect(validate(stockLocationSchema, { name: ' ', kind: 'store' })).toEqual({
               ok: false,
               fieldErrors: { name: 'required' },
          })
          expect(
               validate(stockLocationSchema, {
                    name: 'x'.repeat(STOCK_LOCATION_LIMITS.name + 1),
                    kind: 'store',
               }),
          ).toEqual({ ok: false, fieldErrors: { name: 'tooLong' } })
          expect(validate(stockLocationSchema, { name: 'Cellar', kind: 'cellar' })).toEqual({
               ok: false,
               fieldErrors: { kind: 'required' },
          })
     })
})
