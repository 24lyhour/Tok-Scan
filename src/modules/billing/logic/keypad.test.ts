import { describe, expect, it } from 'vitest'

import { type KeypadKey, pressKey, pressRielKey } from './keypad'

const type = (keys: KeypadKey[], start = '') => keys.reduce(pressKey, start)

describe('POS keypad', () => {
     it('types an amount with cents', () => {
          expect(type(['2', '5', '.', '5', '0'])).toBe('25.50')
     })

     it('starts a dot with 0, and keeps only one dot', () => {
          expect(type(['.', '5'])).toBe('0.5')
          expect(type(['1', '.', '.', '2'])).toBe('1.2')
     })

     it('stops at 2 decimals and 5 whole digits', () => {
          expect(type(['1', '.', '2', '3', '4'])).toBe('1.23')
          expect(type(['9', '9', '9', '9', '9', '9'])).toBe('99999')
     })

     it('replaces a lone 0, and ⌫ removes the last character', () => {
          expect(type(['0', '7'])).toBe('7')
          expect(type(['back'], '12.5')).toBe('12.')
          expect(type(['back'], '')).toBe('')
     })
})

describe('pressRielKey', () => {
     it('whole Riel only', () => {
          expect(pressRielKey('', '5')).toBe('5')
          expect(pressRielKey('5000', '0')).toBe('50000')
          expect(pressRielKey('500', '.')).toBe('500')
          expect(pressRielKey('0', '4')).toBe('4')
          expect(pressRielKey('41000', 'back')).toBe('4100')
          expect(pressRielKey('123456789', '1')).toBe('123456789')
     })
})
