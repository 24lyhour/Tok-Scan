import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { assignMenuSchema } from './menu.schema'
import { positionSchema } from './position.schema'
import { tableSchema } from './table.schema'

describe('tableSchema', () => {
     it('accepts a table and fills in the default zone; no menu = Auto (null)', () => {
          expect(validate(tableSchema, { zone: ' ', seats: '6', shape: 'long', menu: '' })).toEqual(
               {
                    ok: true,
                    data: { zone: 'Indoor', seats: 6, shape: 'long', menu: null },
               },
          )
     })
     it('keeps a chosen menu, refuses a broken one', () => {
          expect(
               validate(tableSchema, { zone: 'VIP', seats: '2', shape: 'round', menu: '7' }),
          ).toEqual({ ok: true, data: { zone: 'VIP', seats: 2, shape: 'round', menu: 7 } })
          expect(
               validate(tableSchema, { zone: 'VIP', seats: '2', shape: 'round', menu: 'x' }),
          ).toEqual({ ok: false, fieldErrors: { menu: 'menuInvalid' } })
     })
     it('refuses 0 seats, half seats and too many', () => {
          for (const seats of ['0', '2.5', '41', 'x']) {
               expect(validate(tableSchema, { zone: 'VIP', seats, shape: 'round' })).toEqual({
                    ok: false,
                    fieldErrors: { seats: 'seatsInvalid' },
               })
          }
     })
     it('refuses an unknown shape', () => {
          const result = validate(tableSchema, { zone: 'VIP', seats: '2', shape: 'star' })
          expect(result).toEqual({ ok: false, fieldErrors: { shape: 'required' } })
     })
})

describe('positionSchema', () => {
     it('accepts a spot inside the room, refuses one outside', () => {
          expect(positionSchema.safeParse({ id: 3, x: 100, y: 200 }).success).toBe(true)
          expect(positionSchema.safeParse({ id: 3, x: -1, y: 200 }).success).toBe(false)
          expect(positionSchema.safeParse({ id: 3, x: 100, y: 99999 }).success).toBe(false)
          expect(positionSchema.safeParse({ id: 0, x: 1, y: 1 }).success).toBe(false)
     })
})

describe('assignMenuSchema', () => {
     it('one or many tables, a menu or Auto', () => {
          expect(assignMenuSchema.parse({ tableIds: [1, 2], menu: '3' })).toEqual({
               tableIds: [1, 2],
               menu: 3,
          })
          expect(assignMenuSchema.parse({ tableIds: [1], menu: '' })).toEqual({
               tableIds: [1],
               menu: null,
          })
     })
     it('refuses no tables, or a broken menu', () => {
          expect(assignMenuSchema.safeParse({ tableIds: [], menu: null }).success).toBe(false)
          expect(assignMenuSchema.safeParse({ tableIds: [1], menu: -4 }).success).toBe(false)
     })
})
