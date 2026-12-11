import { describe, expect, it } from 'vitest'

import { STOCK_ITEM_LIMITS } from '../collections/stock-items/constants'
import { validate } from './stock-item.errors'
import { stockItemSchema } from './stock-item.schema'

const base = { nameEn: 'Jasmine rice', group: '7', baseUnit: 'g' }

describe('stock item form', () => {
     it('accepts a name in three languages (trimmed) and the units', () => {
          const result = validate(stockItemSchema, {
               ...base,
               nameEn: '  Jasmine   rice ',
               nameKm: 'អង្ករ',
          })
          expect(result.ok && result.data.name).toEqual({
               en: 'Jasmine rice',
               km: 'អង្ករ',
               zh: null,
          })
          expect(result.ok && result.data).toMatchObject({
               group: 7,
               baseUnit: 'g',
               buyUnit: null,
               buyFactor: 1,
               averageCost: undefined,
               minLevel: null,
               sku: null,
          })
     })

     it('a buying unit converts to the base unit; its cost becomes a cost per base unit', () => {
          // A 25 kg sack for $30 → $0.0012 a gram
          const result = validate(stockItemSchema, {
               ...base,
               buyUnit: 'sack 25 kg',
               buyFactor: '25,000',
               cost: '30',
               minLevel: '5000',
          })
          expect(result.ok && result.data).toMatchObject({
               buyUnit: 'sack 25 kg',
               buyFactor: 25000,
               averageCost: 0.0012,
               minLevel: 5000,
          })
     })

     it('without a buying unit, the factor is 1 whatever was typed', () => {
          const result = validate(stockItemSchema, { ...base, buyFactor: '24' })
          expect(result.ok && result.data.buyFactor).toBe(1)
     })

     it('refuses an English name missing or too long, and bad numbers', () => {
          expect(validate(stockItemSchema, { ...base, nameEn: ' ' })).toEqual({
               ok: false,
               fieldErrors: { nameEn: 'required' },
          })
          expect(
               validate(stockItemSchema, {
                    ...base,
                    nameEn: 'x'.repeat(STOCK_ITEM_LIMITS.name + 1),
               }),
          ).toEqual({ ok: false, fieldErrors: { nameEn: 'tooLong' } })
          expect(validate(stockItemSchema, { ...base, buyUnit: 'case', buyFactor: '0' })).toEqual({
               ok: false,
               fieldErrors: { buyFactor: 'numberInvalid' },
          })
          expect(validate(stockItemSchema, { ...base, cost: 'abc' })).toEqual({
               ok: false,
               fieldErrors: { cost: 'numberInvalid' },
          })
     })

     it('needs a known unit and group', () => {
          const result = validate(stockItemSchema, { nameEn: 'Salt', group: 'x', baseUnit: 'kg' })
          expect(result.ok).toBe(false)
          expect(!result.ok && result.fieldErrors).toEqual({
               group: 'required',
               baseUnit: 'required',
          })
     })

     it('a group is one id or none (empty); anything else is refused', () => {
          const none = validate(stockItemSchema, { ...base, group: '' })
          expect(none.ok && none.data.group).toBeNull()
          expect(validate(stockItemSchema, { ...base, group: 'dry_goods' })).toMatchObject({
               ok: false,
               fieldErrors: { group: 'required' },
          })
     })
})
