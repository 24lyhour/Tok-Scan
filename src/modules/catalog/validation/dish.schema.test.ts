import { describe, expect, it } from 'vitest'

import { dishSchema } from './dish.schema'
import { validate } from './errors'

const base = { nameEn: 'Fish Amok', category: '3', price: '6.5', available: 'on' }
const options = JSON.stringify([
     {
          name: { en: 'Portion' },
          type: 'single',
          required: true,
          choices: [
               { name: { en: 'Regular' }, priceDelta: '0' },
               { name: { en: 'Large', km: 'ធំ' }, priceDelta: '1.5' },
          ],
     },
     {
          name: { en: 'Add-ons' },
          type: 'multiple',
          required: true,
          choices: [{ name: { en: 'Extra rice' }, priceDelta: '0.5' }],
     },
])

describe('dishSchema', () => {
     it('turns the form into clean, typed dish data', () => {
          const result = validate(dishSchema, { ...base, nameKm: 'អាម៉ុកត្រី', optionGroups: options })
          expect(result.ok).toBe(true)
          if (!result.ok) return
          expect(result.data).toMatchObject({
               name: { en: 'Fish Amok', km: 'អាម៉ុកត្រី', zh: null },
               description: { en: '', km: null, zh: null },
               category: 3,
               price: 6.5,
               status: 'active',
               available: true,
               badge: 'none',
               prepMinutes: null,
          })
          expect(result.data.optionGroups[0]?.choices[1]).toEqual({
               name: { en: 'Large', km: 'ធំ', zh: null },
               priceDelta: 1.5,
          })
          // "Must choose" only applies to pick-one groups
          expect(result.data.optionGroups[1]?.required).toBe(false)
     })

     it('draft switch → hidden; missing "available" → Sold out', () => {
          const result = validate(dishSchema, { ...base, available: undefined, draft: 'on' })
          expect(result).toMatchObject({ ok: true, data: { status: 'draft', available: false } })
     })

     it('keeps money to the cent and refuses bad prices', () => {
          expect(validate(dishSchema, { ...base, price: '1,200.499' })).toMatchObject({
               ok: true,
               data: { price: 1200.5 },
          })
          for (const price of ['', 'abc', '-1', '10001']) {
               expect(validate(dishSchema, { ...base, price })).toMatchObject({
                    ok: false,
                    fieldErrors: { price: 'priceInvalid' },
               })
          }
     })

     it('needs a name and a category', () => {
          expect(validate(dishSchema, { ...base, nameEn: '', category: '' })).toMatchObject({
               ok: false,
               fieldErrors: { nameEn: 'required', category: 'required' },
          })
     })

     it('refuses broken or invalid option groups', () => {
          const bad = (optionGroups: string) =>
               validate(dishSchema, { ...base, optionGroups }).ok === false
          expect(bad('{not json')).toBe(true)
          // a group without choices
          expect(bad(JSON.stringify([{ name: { en: 'Size' }, type: 'single', choices: [] }]))).toBe(
               true,
          )
          // a choice that makes the dish cheaper
          expect(
               bad(
                    JSON.stringify([
                         {
                              name: { en: 'Size' },
                              type: 'single',
                              choices: [{ name: { en: 'S' }, priceDelta: '-1' }],
                         },
                    ]),
               ),
          ).toBe(true)
     })

     it('checks the photo type and size', () => {
          const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.jpg', {
               type: 'image/jpeg',
          })
          const gif = new File(['x'], 'a.gif', { type: 'image/gif' })
          expect(validate(dishSchema, { ...base, photo: big })).toMatchObject({
               fieldErrors: { photo: 'photoSize' },
          })
          expect(validate(dishSchema, { ...base, photo: gif })).toMatchObject({
               fieldErrors: { photo: 'photoType' },
          })
          // an empty file input = no new photo
          expect(validate(dishSchema, { ...base, photo: new File([], '') }).ok).toBe(true)
     })
})

describe('dishSchema: prices per branch (decided 2026-12-07)', () => {
     const parse = (rows: unknown) =>
          validate(dishSchema, { ...base, branchPrices: JSON.stringify(rows) })

     it('reads each branch: an empty price = the menu price, prices to the cent', () => {
          const result = parse([
               { outlet: 1, price: '', soldOut: false },
               { outlet: 2, price: '7.255', soldOut: true },
          ])
          expect(result.ok && result.data.branchPrices).toEqual([
               { outlet: 1, price: null, soldOut: false, sell: true },
               { outlet: 2, price: 7.26, soldOut: true, sell: true },
          ])
     })

     it('Available in: an outlet left unticked does not sell the dish (decided 2026-12-13)', () => {
          const result = parse([
               { outlet: 1, price: '', soldOut: false, sell: true },
               { outlet: 2, price: '', soldOut: false, sell: false },
          ])
          expect(result.ok && result.data.branchPrices.map((r) => r.sell)).toEqual([true, false])
     })

     it('refuses a price that is not one', () => {
          const result = parse([{ outlet: 1, price: 'abc', soldOut: false }])
          expect(result.ok).toBe(false)
     })

     it('is empty when the form has no branches', () => {
          const result = validate(dishSchema, base)
          expect(result.ok && result.data.branchPrices).toEqual([])
     })
})
