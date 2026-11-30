import { describe, expect, it } from 'vitest'

import { todayAtRestaurant } from './profile'

describe('todayAtRestaurant', () => {
     it('uses Phnom Penh time, not the server clock', () => {
          // Mon 23:30 UTC = Tue 06:30 in Phnom Penh (UTC+7)
          expect(todayAtRestaurant(new Date('2026-11-30T23:30:00Z'))).toBe('tue')
          expect(todayAtRestaurant(new Date('2026-11-30T10:00:00Z'))).toBe('mon')
     })
})
