import { describe, expect, it } from 'vitest'

import { initials } from './initials'

describe('initials', () => {
     it('takes the first letter of the first two words', () => {
          expect(initials('E2E Bistro')).toBe('EB')
          expect(initials('lunch')).toBe('L')
     })
     it('ignores the email domain', () => {
          expect(initials('sok.dara@example.com')).toBe('SD')
     })
     it('works with Khmer and Chinese names', () => {
          expect(initials('ម្ហូប ខ្មែរ')).toBe('មខ')
          expect(initials('金边 小馆')).toBe('金小')
     })
     it('falls back when the name is empty', () => {
          expect(initials('   ')).toBe('T')
          expect(initials('', '?')).toBe('?')
     })
})
