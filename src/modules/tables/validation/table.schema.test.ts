import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { positionSchema } from './position.schema'
import { tableSchema } from './table.schema'

describe('tableSchema', () => {
     it('accepts a table and fills in the default zone', () => {
          expect(validate(tableSchema, { zone: ' ', seats: '6', shape: 'long' })).toEqual({
               ok: true,
               data: { zone: 'Indoor', seats: 6, shape: 'long' },
          })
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
