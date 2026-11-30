import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { profileSchema } from './profile.schema'

const base = { days: ['mon', 'tue'], opens: '10:00', closes: '22:00' }

describe('profileSchema (branch info)', () => {
     it('builds the branch data, phone normalised', () => {
          const result = validate(profileSchema, {
               ...base,
               phone: '012 345 678',
               address: '#24, Street 240',
               wifiName: 'Mahob-Guest',
               wifiPassword: 'amok2026',
               wifiShow: 'on',
          })
          expect(result.ok).toBe(true)
          if (!result.ok) return
          expect(result.data).toEqual({
               phone: '+85512345678',
               address: '#24, Street 240',
               openingHours: { days: ['mon', 'tue'], opens: '10:00', closes: '22:00' },
               wifi: { name: 'Mahob-Guest', password: 'amok2026', showOnMenu: true },
          })
     })

     it('everything except the opening hours is optional', () => {
          expect(validate(profileSchema, base).ok).toBe(true)
     })

     it('refuses a wrong phone and no opening day', () => {
          expect(validate(profileSchema, { ...base, phone: '123', days: [] })).toMatchObject({
               ok: false,
               fieldErrors: { phone: 'phoneInvalid', days: 'days' },
          })
     })
})
