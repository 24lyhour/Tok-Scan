import { describe, expect, it } from 'vitest'

import {
     formatMoney,
     formatMonth,
     formatTime,
     interpolate,
     localizeDigits,
     plural,
     usdToKhr,
} from './format'

describe('formatTime', () => {
     it('uses each language’s clock', () => {
          expect(formatTime('22:00', 'en')).toMatch(/^10:00\sPM$/)
          expect(formatTime('22:00', 'zh')).toBe('22:00')
          expect(formatTime('22:00', 'km')).toBe('២២:០០')
          expect(formatTime('09:30', 'km')).toBe('០៩:៣០')
     })
})

describe('other formatters', () => {
     it('fills placeholders and keeps unknown ones', () => {
          expect(interpolate('{n} of {total}', { n: 2 })).toBe('2 of {total}')
     })

     it('writes Khmer numerals only for km', () => {
          expect(localizeDigits(16, 'km')).toBe('១៦')
          expect(localizeDigits(16, 'en')).toBe('16')
     })

     it('picks plural forms', () => {
          const forms = { one: '{count} table', other: '{count} tables' }
          expect(plural('en', 1, forms)).toBe('1 table')
          expect(plural('en', 3, forms)).toBe('3 tables')
     })

     it('formats money like Cambodian menus', () => {
          expect(formatMoney(19)).toBe('$19')
          expect(formatMoney(6.5)).toBe('$6.50')
          expect(formatMoney(26700, 'KHR')).toMatch(/^KHR\s26,700$/)
     })

     it('always shows cents for finance reports', () => {
          expect(formatMoney(19, 'USD', { cents: true })).toBe('$19.00')
          expect(formatMoney(0, 'USD', { cents: true })).toBe('$0.00')
          expect(formatMoney(1234.5, 'USD', { cents: true })).toBe('$1,234.50')
          expect(formatMoney(26700, 'KHR', { cents: true })).toMatch(/^KHR\s26,700$/)
     })
})

describe('formatMonth', () => {
     it('shows month and year', () => {
          expect(formatMonth('2026-08-14T10:00:00Z', 'en')).toBe('Aug 2026')
     })
})

describe('usdToKhr', () => {
     it('converts at the rate and rounds to the nearest 100 Riel', () => {
          expect(usdToKhr(6.5, 4100)).toBe(26_700)
          expect(usdToKhr(30.67, 4100)).toBe(125_700)
          expect(usdToKhr(4.56, 4100)).toBe(18_700)
          expect(usdToKhr(0, 4100)).toBe(0)
     })
})
