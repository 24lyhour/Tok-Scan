import { describe, expect, it } from 'vitest'

import { validate } from './stock-adjust.errors'
import { stockAdjustSchema } from './stock-adjust.schema'

const base = { location: '3', item: '7', reason: 'Opening stock' }

describe('adjust stock form', () => {
     it('accepts add / remove / waste with a quantity above zero', () => {
          const result = validate(stockAdjustSchema, { ...base, mode: 'add', quantity: '5,000' })
          expect(result.ok && result.data).toEqual({
               location: 3,
               item: 7,
               mode: 'add',
               quantity: 5000,
               reason: 'Opening stock',
          })
          expect(validate(stockAdjustSchema, { ...base, mode: 'waste', quantity: '0' })).toEqual({
               ok: false,
               fieldErrors: { quantity: 'numberInvalid' },
          })
     })

     it('a count may be zero (none left)', () => {
          const result = validate(stockAdjustSchema, { ...base, mode: 'count', quantity: '0' })
          expect(result.ok && result.data.quantity).toBe(0)
     })

     it('needs a location, an item, a known mode and a reason', () => {
          const result = validate(stockAdjustSchema, {
               location: '',
               item: '',
               mode: 'steal',
               quantity: '1',
               reason: ' ',
          })
          expect(!result.ok && result.fieldErrors).toEqual({
               location: 'required',
               item: 'required',
               mode: 'required',
               reason: 'required',
          })
     })
})
