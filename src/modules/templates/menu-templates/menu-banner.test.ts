import { describe, expect, it } from 'vitest'

import { templates } from '@/i18n/en/templates'

import { menuBannerOf } from './menu-banner'

const guest = templates.guest

const lunch = {
     id: 1,
     name: { en: 'Lunch', km: 'អាហារថ្ងៃត្រង់' },
     isDefault: false,
     schedule: { type: 'timed' as const, days: [], opens: '11:00', closes: '14:30' },
}
const drinks = {
     id: 2,
     name: { en: 'Drinks' },
     isDefault: true,
     schedule: { type: 'allDay' as const, days: [], opens: '', closes: '' },
}
const dinner = { ...lunch, id: 3, name: { en: 'Dinner' } }

describe('menuBannerOf', () => {
     it('one menu on, with its hours, in the guest’s language', () => {
          expect(
               menuBannerOf({
                    shown: [lunch],
                    next: null,
                    menuCount: 3,
                    locale: 'km',
                    copy: guest,
               }),
          ).toEqual({ name: 'អាហារថ្ងៃត្រង់', hours: '11:00–14:30', next: null })
     })
     it('several menus on: their names together, no hours', () => {
          expect(
               menuBannerOf({
                    shown: [lunch, drinks],
                    next: null,
                    menuCount: 3,
                    locale: 'en',
                    copy: guest,
               }),
          ).toMatchObject({ name: 'Lunch · Drinks', hours: null })
     })
     it('off-hours: the next menu', () => {
          expect(
               menuBannerOf({
                    shown: [drinks],
                    next: { menu: dinner, opens: '17:00' },
                    menuCount: 3,
                    locale: 'en',
                    copy: guest,
               })?.next,
          ).toBe('Dinner from 17:00')
     })
     it('no bar for a restaurant with one menu (or none on)', () => {
          expect(
               menuBannerOf({
                    shown: [lunch],
                    next: null,
                    menuCount: 1,
                    locale: 'en',
                    copy: guest,
               }),
          ).toBeNull()
          expect(
               menuBannerOf({ shown: [], next: null, menuCount: 3, locale: 'en', copy: guest }),
          ).toBeNull()
     })
})
