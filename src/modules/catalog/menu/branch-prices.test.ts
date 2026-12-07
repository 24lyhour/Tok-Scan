import { describe, expect, it } from 'vitest'

import { atBranch, changesDish } from './branch-prices'

const dish = { id: 1, price: 6.5, available: true }

describe('atBranch', () => {
     it('keeps the menu price and availability with no change for the branch', () => {
          expect(atBranch(dish, undefined)).toEqual(dish)
          expect(atBranch(dish, { price: null, soldOut: false })).toEqual(dish)
     })

     it('uses the branch price, and sells out at that branch only', () => {
          expect(atBranch(dish, { price: 7, soldOut: false })).toEqual({ ...dish, price: 7 })
          expect(atBranch(dish, { price: null, soldOut: true })).toEqual({
               ...dish,
               available: false,
          })
     })

     it('keeps a dish sold out everywhere sold out, whatever the branch says', () => {
          expect(atBranch({ ...dish, available: false }, { price: 5, soldOut: false })).toEqual({
               ...dish,
               available: false,
               price: 5,
          })
     })
})

describe('changesDish', () => {
     it('is a change only with a price or sold out', () => {
          expect(changesDish({ price: null, soldOut: false })).toBe(false)
          expect(changesDish({ price: 0, soldOut: false })).toBe(true)
          expect(changesDish({ price: null, soldOut: true })).toBe(true)
     })
})
