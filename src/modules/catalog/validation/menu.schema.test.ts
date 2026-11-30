import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { menuSchema } from './menu.schema'

describe('menuSchema', () => {
     it('timed: keeps days and times', () => {
          const result = validate(menuSchema, {
               nameEn: 'Lunch',
               nameKm: 'អាហារថ្ងៃត្រង់',
               schedule: 'timed',
               days: ['mon', 'tue'],
               opens: '11:00',
               closes: '14:30',
          })
          expect(result).toEqual({
               ok: true,
               data: {
                    menu: {
                         name: { en: 'Lunch', km: 'អាហារថ្ងៃត្រង់', zh: null },
                         schedule: {
                              type: 'timed',
                              days: ['mon', 'tue'],
                              opens: '11:00',
                              closes: '14:30',
                         },
                         isDefault: false,
                    },
                    categories: [],
                    tables: [],
               },
          })
     })

     it('all day: days and times are dropped', () => {
          const result = validate(menuSchema, {
               nameEn: 'All day',
               schedule: 'allDay',
               days: ['mon'],
               opens: '11:00',
               isDefault: 'on',
          })
          expect(result.ok && result.data.menu.schedule).toEqual({
               type: 'allDay',
               days: [],
               opens: null,
               closes: null,
          })
          expect(result.ok && result.data.menu.isDefault).toBe(true)
     })

     it('timed needs a day and two different valid times', () => {
          expect(
               validate(menuSchema, {
                    nameEn: 'Dinner',
                    schedule: 'timed',
                    days: [],
                    opens: '25:00',
                    closes: '25:00',
               }),
          ).toMatchObject({
               ok: false,
               fieldErrors: { days: 'days', opens: 'time', closes: 'time' },
          })
     })

     it('a name is required', () => {
          expect(validate(menuSchema, { nameEn: ' ', schedule: 'allDay' })).toMatchObject({
               ok: false,
               fieldErrors: { nameEn: 'required' },
          })
     })

     it('categories and tables: the ticked ids', () => {
          const result = validate(menuSchema, {
               nameEn: 'Bar',
               schedule: 'allDay',
               categories: ['3', '4'],
               tables: ['7'],
          })
          expect(result.ok && [result.data.categories, result.data.tables]).toEqual([[3, 4], [7]])
     })
})
