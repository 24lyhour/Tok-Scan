import { describe, expect, it } from 'vitest'

import { validate } from './stock-group.errors'
import { stockGroupSchema } from './stock-group.schema'

describe('stock group form', () => {
     it('needs an English name; Khmer, Chinese and the order are optional', () => {
          const ok = validate(stockGroupSchema, { nameEn: ' Bar ', nameKm: '', nameZh: '' })
          expect(ok).toEqual({
               ok: true,
               data: { name: { en: 'Bar', km: null, zh: null }, sortOrder: 0 },
          })
          expect(validate(stockGroupSchema, { nameEn: '' })).toMatchObject({
               ok: false,
               fieldErrors: { nameEn: 'required' },
          })
     })

     it('keeps the order as a whole number and refuses a bad one', () => {
          expect(validate(stockGroupSchema, { nameEn: 'Bar', sortOrder: '2' })).toMatchObject({
               ok: true,
               data: { sortOrder: 2 },
          })
          expect(validate(stockGroupSchema, { nameEn: 'Bar', sortOrder: 'x' })).toMatchObject({
               ok: false,
               fieldErrors: { sortOrder: 'numberInvalid' },
          })
          expect(validate(stockGroupSchema, { nameEn: 'x'.repeat(41) })).toMatchObject({
               ok: false,
               fieldErrors: { nameEn: 'tooLong' },
          })
     })
})
