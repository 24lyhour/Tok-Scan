import { describe, expect, it } from 'vitest'

import { categorySchema } from './category.schema'
import { validate } from './errors'

describe('categorySchema', () => {
     it('needs an English name; Khmer and Chinese are optional (blank = null)', () => {
          const result = validate(categorySchema, {
               nameEn: '  Khmer   Classics ',
               nameKm: 'ម្ហូបខ្មែរ',
               nameZh: '',
          })
          expect(result).toEqual({
               ok: true,
               data: {
                    name: { en: 'Khmer Classics', km: 'ម្ហូបខ្មែរ', zh: null },
                    menus: [],
                    status: 'active',
               },
          })
     })

     it('menus: the ticked ones as ids; none = every menu', () => {
          const result = validate(categorySchema, { nameEn: 'Drinks', menus: ['3', '7'] })
          expect(result.ok && result.data.menus).toEqual([3, 7])
          expect(validate(categorySchema, { nameEn: 'Drinks', menus: ['x'] }).ok).toBe(false)
     })

     it('refuses a missing or too long name', () => {
          expect(validate(categorySchema, { nameEn: ' ' })).toMatchObject({
               ok: false,
               fieldErrors: { nameEn: 'required' },
          })
          expect(validate(categorySchema, { nameEn: 'x'.repeat(61) })).toMatchObject({
               ok: false,
               fieldErrors: { nameEn: 'tooLong' },
          })
     })

     it('"Hide from guests" on = hidden', () => {
          const result = validate(categorySchema, { nameEn: 'Seasonal', hidden: 'on' })
          expect(result.ok && result.data.status).toBe('hidden')
     })
})
