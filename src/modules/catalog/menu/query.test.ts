import { describe, expect, it } from 'vitest'

import { menuHref, parseMenuQuery } from './query'

describe('menu query', () => {
     it('reads filters from the URL, ignoring bad values', () => {
          expect(parseMenuQuery({ category: '4', tab: 'soldOut', q: ' amok ' })).toEqual({
               category: 4,
               tab: 'soldOut',
               q: 'amok',
          })
          expect(parseMenuQuery({ category: 'x', tab: 'nope' })).toEqual({
               category: null,
               tab: 'all',
               q: '',
          })
     })

     it('builds links that keep the other filters', () => {
          const query = parseMenuQuery({ category: '4', q: 'rice' })
          expect(menuHref('/menu', query, { tab: 'draft' })).toBe(
               '/menu?category=4&tab=draft&q=rice',
          )
          expect(menuHref('/menu', query, { category: null, q: '' })).toBe('/menu')
     })
})
