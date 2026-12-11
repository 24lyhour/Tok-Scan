import { describe, expect, it } from 'vitest'

import { validate } from './recipe.errors'
import { recipeSchema } from './recipe.schema'

describe('recipe form', () => {
     it('reads the lines row by row and drops empty rows', () => {
          const result = validate(recipeSchema, {
               product: '12',
               lineItem: ['4', '', '9'],
               lineQuantity: ['180', '', '1,000.5'],
          })
          expect(result.ok && result.data).toEqual({
               product: 12,
               lines: [
                    { item: 4, quantity: 180 },
                    { item: 9, quantity: 1000.5 },
               ],
          })
     })

     it('no lines at all is allowed (the recipe is cleared)', () => {
          const result = validate(recipeSchema, { product: '12' })
          expect(result.ok && result.data.lines).toEqual([])
     })

     it('refuses a line without item, a bad quantity, or the same item twice', () => {
          expect(
               validate(recipeSchema, { product: '1', lineItem: [''], lineQuantity: ['5'] }),
          ).toEqual({ ok: false, fieldErrors: { lines: 'required' } })
          expect(
               validate(recipeSchema, { product: '1', lineItem: ['3'], lineQuantity: ['0'] }),
          ).toEqual({ ok: false, fieldErrors: { lines: 'numberInvalid' } })
          expect(
               validate(recipeSchema, {
                    product: '1',
                    lineItem: ['3', '3'],
                    lineQuantity: ['1', '2'],
               }),
          ).toEqual({ ok: false, fieldErrors: { lines: 'duplicate' } })
     })
})
