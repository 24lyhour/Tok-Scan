import { describe, expect, it } from 'vitest'

import type { MenuDish } from '@/modules/catalog'

import { priceLines } from './price-lines'

const amok: MenuDish = {
     id: 1,
     name: { en: 'Fish Amok' },
     description: null,
     price: 6.5,
     status: 'active',
     category: 1,
     available: true,
     badge: 'none',
     prepMinutes: null,
     photo: null,
     optionGroups: [
          {
               name: { en: 'Portion' },
               type: 'single',
               required: true,
               choices: [
                    { name: { en: 'Regular' }, priceDelta: 0 },
                    { name: { en: 'Large' }, priceDelta: 1.5 },
               ],
          },
          {
               name: { en: 'Add-ons' },
               type: 'multiple',
               required: false,
               choices: [{ name: { en: 'Extra rice' }, priceDelta: 0.5 }],
          },
     ],
}
const soldOut: MenuDish = { ...amok, id: 2, available: false, optionGroups: [] }
const dishes = new Map([
     [amok.id, amok],
     [soldOut.id, soldOut],
])
const line = (over: object = {}) => ({
     dish: 1,
     quantity: 2,
     choices: [{ group: 0, choice: 1 }],
     note: '',
     ...over,
})

describe('priceLines', () => {
     it('prices from the database: dish + options × quantity', () => {
          const result = priceLines(
               [
                    line({
                         choices: [
                              { group: 0, choice: 1 },
                              { group: 1, choice: 0 },
                         ],
                    }),
               ],
               dishes,
          )
          expect(result).toMatchObject({
               ok: true,
               lines: [{ product: 1, unitPrice: 8.5, quantity: 2, lineTotal: 17 }],
          })
     })
     it('refuses a sold-out dish, or one not on the menu now', () => {
          expect(priceLines([line({ dish: 2, choices: [] })], dishes)).toEqual({
               ok: false,
               error: 'dishUnavailable',
          })
          expect(priceLines([line({ dish: 99 })], dishes)).toEqual({
               ok: false,
               error: 'dishUnavailable',
          })
     })
     it('refuses a missing required choice, two picks in a single group, or a made-up choice', () => {
          for (const choices of [
               [],
               [
                    { group: 0, choice: 0 },
                    { group: 0, choice: 1 },
               ],
               [{ group: 0, choice: 7 }],
               [
                    { group: 0, choice: 0 },
                    { group: 5, choice: 0 },
               ],
          ]) {
               expect(priceLines([line({ choices })], dishes)).toEqual({
                    ok: false,
                    error: 'optionsInvalid',
               })
          }
     })
})
