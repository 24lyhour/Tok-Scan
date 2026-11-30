import { describe, expect, it } from 'vitest'

import { listHref, parseListQuery } from './list-query'

const TABS = ['all', 'active', 'hidden'] as const

describe('list query', () => {
     it('reads tab, search and page; unknown values fall back', () => {
          expect(parseListQuery({ tab: 'hidden', q: ' amok ', page: '3' }, TABS)).toEqual({
               tab: 'hidden',
               q: 'amok',
               page: 3,
          })
          expect(parseListQuery({ tab: 'nope', page: '-2' }, TABS)).toEqual({
               tab: 'all',
               q: '',
               page: 1,
          })
     })

     it('builds the URL without defaults', () => {
          expect(listHref('/x', { tab: 'all', q: '', page: 1 })).toBe('/x')
          expect(listHref('/x', { tab: 'hidden', q: 'amok', page: 2, category: 4 })).toBe(
               '/x?tab=hidden&q=amok&page=2&category=4',
          )
     })
})
