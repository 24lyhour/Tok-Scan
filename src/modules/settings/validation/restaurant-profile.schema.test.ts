import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { restaurantProfileSchema } from './restaurant-profile.schema'

describe('restaurantProfileSchema', () => {
     it('builds the organization data: description in 3 languages + social links', () => {
          const result = validate(restaurantProfileSchema, {
               descriptionEn: 'Modern Khmer kitchen',
               descriptionKm: 'ម្ហូបខ្មែរទំនើប',
               instagram: '@mahob',
               facebook: 'https://facebook.com/mahob',
          })
          expect(result.ok).toBe(true)
          if (!result.ok) return
          expect(result.data.description).toEqual({
               en: 'Modern Khmer kitchen',
               km: 'ម្ហូបខ្មែរទំនើប',
               zh: null,
          })
          expect(result.data.social).toEqual({
               facebook: 'https://facebook.com/mahob',
               instagram: '@mahob',
               tiktok: '',
               telegram: '',
          })
          expect(result.data.removeLogo).toBe(false)
     })

     it('everything is optional', () => {
          expect(validate(restaurantProfileSchema, {}).ok).toBe(true)
     })

     it('refuses a bad link and a too-long description', () => {
          expect(
               validate(restaurantProfileSchema, {
                    tiktok: 'not a link!',
                    descriptionEn: 'x'.repeat(301),
               }),
          ).toMatchObject({
               ok: false,
               fieldErrors: { tiktok: 'linkInvalid', descriptionEn: 'tooLong' },
          })
     })

     it('refuses a file that isn’t an image', () => {
          const pdf = new File(['%PDF'], 'menu.pdf', { type: 'application/pdf' })
          expect(validate(restaurantProfileSchema, { logo: pdf })).toMatchObject({
               ok: false,
               fieldErrors: { logo: 'photoType' },
          })
     })
})
