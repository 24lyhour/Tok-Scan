import { describe, expect, it } from 'vitest'

import type { MenuCategory } from '../types'
import { categoriesHref, filterCategories, parseCategoriesQuery } from './query'

const category = (
     id: number,
     en: string,
     status: MenuCategory['status'],
     km?: string,
): MenuCategory => ({ id, name: { en, km: km ?? null, zh: null }, dishes: 0, menus: [], status })

const all = [
     category(1, 'Khmer Classics', 'active', 'ម្ហូបខ្មែរ'),
     category(2, 'Noodles', 'active'),
     category(3, 'Seasonal', 'hidden'),
]

describe('categories query', () => {
     it('reads ?tab and ?q; unknown values fall back', () => {
          expect(parseCategoriesQuery({ tab: 'hidden', q: ' noo ' })).toEqual({
               tab: 'hidden',
               q: 'noo',
               page: 1,
          })
          expect(parseCategoriesQuery({ tab: 'nope' })).toEqual({ tab: 'all', q: '', page: 1 })
     })

     it('builds the URL', () => {
          expect(
               categoriesHref(
                    '/menu/categories',
                    { tab: 'all', q: '', page: 1 },
                    { tab: 'hidden' },
               ),
          ).toBe('/menu/categories?tab=hidden')
     })

     it('tabs filter by status; counts follow the search', () => {
          expect(
               filterCategories(all, { tab: 'hidden', q: '', page: 1 }).rows.map((c) => c.id),
          ).toEqual([3])
          expect(filterCategories(all, { tab: 'all', q: '', page: 1 }).counts).toEqual({
               all: 3,
               active: 2,
               hidden: 1,
          })
          expect(filterCategories(all, { tab: 'all', q: 'NOOD', page: 1 }).counts).toEqual({
               all: 1,
               active: 1,
               hidden: 0,
          })
     })

     it('search finds the Khmer name too', () => {
          expect(
               filterCategories(all, { tab: 'all', q: 'ខ្មែរ', page: 1 }).rows.map((c) => c.id),
          ).toEqual([1])
     })
})
