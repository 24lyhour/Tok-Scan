import { describe, expect, it } from 'vitest'

import { validate } from './receipt.errors'
import { receiptSchema } from './receipt.schema'

describe('receive goods form', () => {
     it('reads the lines row by row; an empty cost is 0; empty rows dropped', () => {
          const result = validate(receiptSchema, {
               location: '2',
               supplier: ' Lucky Market ',
               invoiceRef: 'INV-77',
               lineItem: ['5', '', '8'],
               lineQuantity: ['2', '', '1,000'],
               lineCost: ['30', '', ''],
          })
          expect(result.ok && result.data).toEqual({
               location: 2,
               supplier: 'Lucky Market',
               invoiceRef: 'INV-77',
               lines: [
                    { item: 5, quantity: 2, cost: 30 },
                    { item: 8, quantity: 1000, cost: 0 },
               ],
          })
     })

     it('needs at least one line, each with an item and a quantity above zero', () => {
          expect(validate(receiptSchema, { location: '2' })).toEqual({
               ok: false,
               fieldErrors: { lines: 'linesRequired' },
          })
          expect(
               validate(receiptSchema, {
                    location: '2',
                    lineItem: ['5'],
                    lineQuantity: ['0'],
                    lineCost: ['1'],
               }),
          ).toEqual({ ok: false, fieldErrors: { lines: 'numberInvalid' } })
          expect(
               validate(receiptSchema, {
                    location: '2',
                    lineItem: ['5', '5'],
                    lineQuantity: ['1', '1'],
                    lineCost: ['1', '1'],
               }),
          ).toEqual({ ok: false, fieldErrors: { lines: 'duplicate' } })
     })
})
