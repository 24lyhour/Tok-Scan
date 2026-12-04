import { describe, expect, it } from 'vitest'

import {
     emptyNoteCount,
     noteCountTouched,
     noteQuantity,
     noteTotal,
     otherAmount,
} from './note-count'

describe('noteTotal', () => {
     it('adds up the dollar notes, plus other, to the cent', () => {
          expect(noteTotal({ notes: { 100: '85', 50: '4', 20: '10' }, other: '0.30' }, 'USD')).toBe(
               8_900.3,
          )
     })

     it('adds up the Riel notes, whole', () => {
          // The screenshot's drawer: ៛110,400
          expect(
               noteTotal({ notes: { 100_000: '1', 5_000: '2', 200: '2' }, other: '' }, 'KHR'),
          ).toBe(110_400)
     })

     it('ignores what is not a whole count of notes, and notes of the other currency', () => {
          expect(
               noteTotal(
                    { notes: { 100: '-2', 50: '1.5', 20: 'x', 5_000: '3' }, other: '' },
                    'USD',
               ),
          ).toBe(0)
          expect(noteTotal(emptyNoteCount(), 'KHR')).toBe(0)
     })
})

describe('note count input', () => {
     it('reads quantities and other amounts leniently', () => {
          expect(noteQuantity(' 12 ')).toBe(12)
          expect(noteQuantity('')).toBe(0)
          expect(noteQuantity(undefined)).toBe(0)
          expect(otherAmount('1,250.5')).toBe(1_250.5)
          expect(otherAmount('-3')).toBe(0)
     })

     it('is touched once anything is typed, even a 0', () => {
          expect(noteCountTouched(emptyNoteCount())).toBe(false)
          expect(noteCountTouched({ notes: { 100: '0' }, other: '' })).toBe(true)
          expect(noteCountTouched({ notes: { 100: ' ' }, other: '' })).toBe(false)
          expect(noteCountTouched({ notes: {}, other: '5' })).toBe(true)
     })
})
