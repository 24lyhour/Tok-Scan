import { describe, expect, it } from 'vitest'

import { pickActiveOutlet } from './active'

const outlets = [
     { id: 1, status: 'active' },
     { id: 2, status: 'active' },
     { id: 3, status: 'archived' },
]

describe('pickActiveOutlet', () => {
     it('uses the outlet in the cookie', () => {
          expect(pickActiveOutlet(outlets, '2')?.id).toBe(2)
     })
     it('falls back to the first outlet: no cookie, another organization’s outlet, nonsense', () => {
          expect(pickActiveOutlet(outlets, undefined)?.id).toBe(1)
          expect(pickActiveOutlet(outlets, '99')?.id).toBe(1)
          expect(pickActiveOutlet(outlets, 'abc')?.id).toBe(1)
     })
     it('never picks an archived outlet while an open one exists', () => {
          expect(pickActiveOutlet(outlets, '3')?.id).toBe(1)
          expect(pickActiveOutlet([{ id: 3, status: 'archived' }], '3')?.id).toBe(3)
     })
     it('no outlets: none', () => {
          expect(pickActiveOutlet([], '1')).toBeNull()
     })
})
