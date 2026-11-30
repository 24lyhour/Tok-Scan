import { describe, expect, it } from 'vitest'

import { pickText } from './translated-text'

describe('pickText', () => {
     const name = { en: 'Fish Amok', km: 'អាម៉ុកត្រី', zh: '' }

     it('shows the guest’s language', () => {
          expect(pickText(name, 'km')).toBe('អាម៉ុកត្រី')
     })

     it('falls back to English when a translation is missing or blank', () => {
          expect(pickText(name, 'zh')).toBe('Fish Amok')
          expect(pickText({ en: 'Rice', km: '   ' }, 'km')).toBe('Rice')
     })

     it('handles no text at all', () => {
          expect(pickText(null, 'en')).toBe('')
     })
})
