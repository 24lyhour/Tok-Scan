import { describe, expect, it } from 'vitest'

import { receiveTransferSchema, transferSchema } from './transfer.schema'

describe('send a transfer', () => {
     it('keeps the filled lines (base units, rounded), drops empty rows', () => {
          const r = transferSchema.safeParse({
               from: '1',
               to: '2',
               note: ' for the bar ',
               lineItem: ['5', '', '6'],
               lineQuantity: ['1,500', '', '0.12345'],
          })
          expect(r.success && r.data).toEqual({
               from: 1,
               to: 2,
               note: 'for the bar',
               lines: [
                    { item: 5, quantity: 1500 },
                    { item: 6, quantity: 0.123 },
               ],
          })
     })

     it('refuses the same location, no lines, a twice-listed item, a bad quantity', () => {
          const issue = (input: object) => {
               const r = transferSchema.safeParse(input)
               return r.success ? null : r.error.issues[0]?.message
          }
          const base = { from: '1', to: '2', lineItem: ['5'], lineQuantity: ['10'] }
          expect(issue({ ...base, to: '1' })).toBe('sameLocation')
          expect(issue({ ...base, lineItem: [], lineQuantity: [] })).toBe('linesRequired')
          expect(issue({ ...base, lineItem: ['5', '5'], lineQuantity: ['1', '2'] })).toBe(
               'duplicate',
          )
          expect(issue({ ...base, lineQuantity: ['0'] })).toBe('numberInvalid')
          expect(issue({ ...base, lineQuantity: ['abc'] })).toBe('numberInvalid')
          expect(issue({ ...base, lineItem: [''] })).toBe('required')
     })
})

describe('receive a transfer', () => {
     it('reads what arrived per item; empty = nothing arrived', () => {
          const r = receiveTransferSchema.safeParse({
               id: '9',
               receivedItem: ['5', '6'],
               receivedQuantity: ['900', ''],
          })
          expect(r.success && r.data).toEqual({
               id: 9,
               received: [
                    { item: 5, quantity: 900 },
                    { item: 6, quantity: 0 },
               ],
          })
          expect(
               receiveTransferSchema.safeParse({
                    id: '9',
                    receivedItem: ['5'],
                    receivedQuantity: ['-1'],
               }).success,
          ).toBe(false)
     })
})
