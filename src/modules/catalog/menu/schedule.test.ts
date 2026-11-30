import { describe, expect, it } from 'vitest'

import { isMenuOn, menuForTable, type MenuSchedule, menuNow, restaurantClock } from './schedule'

const weekdays: MenuSchedule['days'] = ['mon', 'tue', 'wed', 'thu', 'fri']
const lunch = {
     id: 1,
     isDefault: false,
     schedule: { type: 'timed', days: weekdays, opens: '11:00', closes: '14:30' },
} as const satisfies { id: number; isDefault: boolean; schedule: MenuSchedule }
const dinner = {
     id: 2,
     isDefault: false,
     schedule: { type: 'timed', days: weekdays, opens: '17:00', closes: '22:00' },
} as const satisfies { id: number; isDefault: boolean; schedule: MenuSchedule }
const allDay = {
     id: 3,
     isDefault: true,
     schedule: { type: 'allDay', days: [], opens: '', closes: '' },
} as const satisfies { id: number; isDefault: boolean; schedule: MenuSchedule }
const lateBar = {
     id: 4,
     isDefault: false,
     schedule: { type: 'timed', days: ['fri'], opens: '22:00', closes: '02:00' },
} as const satisfies { id: number; isDefault: boolean; schedule: MenuSchedule }

const menus = [lunch, dinner, allDay]

describe('isMenuOn', () => {
     it('timed: on the chosen days, from opens until (not including) closes', () => {
          expect(isMenuOn(lunch.schedule, { weekday: 'mon', time: '11:00' })).toBe(true)
          expect(isMenuOn(lunch.schedule, { weekday: 'mon', time: '14:30' })).toBe(false)
          expect(isMenuOn(lunch.schedule, { weekday: 'sat', time: '12:00' })).toBe(false)
     })
     it('after midnight counts for the day the menu started', () => {
          expect(isMenuOn(lateBar.schedule, { weekday: 'fri', time: '23:30' })).toBe(true)
          expect(isMenuOn(lateBar.schedule, { weekday: 'sat', time: '01:30' })).toBe(true)
          expect(isMenuOn(lateBar.schedule, { weekday: 'sat', time: '02:00' })).toBe(false)
     })
     it('all day: always on', () => {
          expect(isMenuOn(allDay.schedule, { weekday: 'sun', time: '03:00' })).toBe(true)
     })
})

describe('menuNow', () => {
     it('every menu that is on, together (Lunch + the all-day one)', () => {
          expect(menuNow(menus, { weekday: 'tue', time: '12:00' })).toMatchObject({
               current: [lunch, allDay],
               scheduled: true,
          })
     })
     it('between menus: only the all-day one is on', () => {
          expect(menuNow(menus, { weekday: 'tue', time: '15:00' }).current).toEqual([allDay])
     })
     it('no schedule matches: the default menu, with the next menu today', () => {
          const result = menuNow([lunch, { ...dinner, isDefault: true }], {
               weekday: 'tue',
               time: '15:00',
          })
          expect(result.scheduled).toBe(false)
          expect(result.current.map((m) => m.id)).toEqual([2])
          expect(result.next).toEqual({ menu: { ...dinner, isDefault: true }, opens: '17:00' })
     })
     it('no menus at all: nothing (the guest page shows every category)', () => {
          expect(menuNow([], { weekday: 'mon', time: '12:00' })).toEqual({
               current: [],
               scheduled: false,
               next: null,
          })
     })
})

describe('restaurantClock', () => {
     it('uses Phnom Penh time (UTC+7)', () => {
          // Monday 2026-11-30 05:30 UTC = 12:30 in Phnom Penh
          expect(restaurantClock(new Date('2026-11-30T05:30:00Z'))).toEqual({
               weekday: 'mon',
               time: '12:30',
          })
     })
})

describe('menuForTable', () => {
     it('a table with its own menu always gets it, whatever the time', () => {
          expect(menuForTable(menus, dinner.id, { weekday: 'tue', time: '09:00' }).current).toEqual(
               [dinner],
          )
     })
     it('no menu of its own (or a deleted one): the menu on now', () => {
          expect(menuForTable(menus, null, { weekday: 'tue', time: '12:00' }).current).toContain(
               lunch,
          )
          expect(menuForTable(menus, 999, { weekday: 'tue', time: '12:00' }).current).toContain(
               lunch,
          )
     })
})
