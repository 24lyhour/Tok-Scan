import { describe, expect, it } from 'vitest'

import { filterMenus, type MenuRow, parseMenusQuery } from './query'

const row = (id: number, en: string, live: boolean, km?: string): MenuRow => ({
     id,
     name: { en, km: km ?? null, zh: null },
     isDefault: id === 1,
     schedule: { type: 'allDay', days: [], opens: '', closes: '' },
     categories: 0,
     live,
     tables: [],
})
const rows = [
     row(1, 'Lunch', true, 'អាហារថ្ងៃត្រង់'),
     row(2, 'Dinner', false),
     row(3, 'Drinks', false),
]

describe('menus list', () => {
     it('reads ?tab and ?q', () => {
          expect(parseMenusQuery({ tab: 'live', q: ' din ' })).toEqual({
               tab: 'live',
               q: 'din',
               page: 1,
          })
          expect(parseMenusQuery({ tab: 'x' }).tab).toBe('all')
     })
     it('tabs: showing now / not now, with counts', () => {
          const all = filterMenus(rows, { tab: 'all', q: '', page: 1 })
          expect(all.counts).toEqual({ all: 3, live: 1, off: 2 })
          expect(filterMenus(rows, { tab: 'off', q: '', page: 1 }).rows.map((r) => r.id)).toEqual([
               2, 3,
          ])
     })
     it('search in any language', () => {
          expect(
               filterMenus(rows, { tab: 'all', q: 'ថ្ងៃត្រង់', page: 1 }).rows.map((r) => r.id),
          ).toEqual([1])
          expect(filterMenus(rows, { tab: 'all', q: 'DR', page: 1 }).counts.all).toBe(1)
     })
})
