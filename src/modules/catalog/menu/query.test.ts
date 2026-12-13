import { describe, expect, it } from 'vitest'

import { menuHref, parseMenuQuery } from './query'

describe('menu query', () => {
     it('reads filters from the URL, ignoring bad values', () => {
          expect(parseMenuQuery({ category: '4', tab: 'soldOut', q: ' amok ' })).toEqual({
               menu: null,
               category: 4,
               tab: 'soldOut',
               q: 'amok',
               everywhere: false,
          })
          expect(parseMenuQuery({ category: 'x', tab: 'nope' })).toEqual({
               menu: null,
               category: null,
               tab: 'all',
               q: '',
               everywhere: false,
          })
     })

     it('builds links that keep the other filters', () => {
          const query = parseMenuQuery({ category: '4', q: 'rice' })
          expect(menuHref('/menu', query, { tab: 'draft' })).toBe(
               '/menu?category=4&tab=draft&q=rice',
          )
          expect(menuHref('/menu', query, { category: null, q: '' })).toBe('/menu')
     })

     it('keeps the chosen menu', () => {
          const query = parseMenuQuery({ menu: '2', category: '4' })
          expect(query.menu).toBe(2)
          expect(menuHref('/menu', query, { category: null })).toBe('/menu?menu=2')
          expect(menuHref('/menu', query, { menu: null, category: null })).toBe('/menu')
     })

     it('every outlet’s dishes (?outlets=all) — kept by the other links', () => {
          const query = parseMenuQuery({ outlets: 'all', category: '4' })
          expect(query.everywhere).toBe(true)
          expect(menuHref('/menu', query, { tab: 'draft' })).toBe(
               '/menu?category=4&tab=draft&outlets=all',
          )
          expect(menuHref('/menu', query, { everywhere: false })).toBe('/menu?category=4')
          expect(parseMenuQuery({ outlets: 'x' }).everywhere).toBe(false)
     })
})
