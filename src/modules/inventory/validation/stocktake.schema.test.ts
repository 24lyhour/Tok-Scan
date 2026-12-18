import { describe, expect, it } from 'vitest'

import { startStocktakeSchema, stocktakeCountsSchema } from './stocktake.schema'

describe('stocktake forms', () => {
     it('needs a location to start', () => {
          expect(startStocktakeSchema.safeParse({ location: '', note: '' }).success).toBe(false)
          expect(startStocktakeSchema.parse({ location: '3', note: ' Monday ' })).toEqual({
               location: 3,
               note: 'Monday',
          })
     })

     it('reads counts row by row, empty = not counted', () => {
          expect(
               stocktakeCountsSchema.parse({
                    id: '7',
                    countItem: ['1', '2', '3'],
                    countQuantity: ['1,250.5', '', '0'],
               }),
          ).toEqual({
               id: 7,
               counts: [
                    { item: 1, counted: 1250.5 },
                    { item: 2, counted: null },
                    { item: 3, counted: 0 },
               ],
          })
     })

     it('refuses a negative or unreadable count', () => {
          for (const bad of ['-1', 'abc'])
               expect(
                    stocktakeCountsSchema.safeParse({
                         id: '7',
                         countItem: ['1'],
                         countQuantity: [bad],
                    }).success,
               ).toBe(false)
     })
})
