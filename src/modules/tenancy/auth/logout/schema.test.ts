import { describe, expect, it } from 'vitest'

import { logoutSchema } from './schema'

const next = (value: unknown) => logoutSchema.parse({ next: value }).next

describe('logoutSchema', () => {
     it('keeps our own login pages', () => {
          expect(next('/login')).toBe('/login')
          expect(next('/admin/login')).toBe('/admin/login')
     })

     it('sends anything else to /login (never another site)', () => {
          expect(next('https://evil.example')).toBe('/login')
          expect(next('//evil.example')).toBe('/login')
          expect(next('/dashboard')).toBe('/login')
          expect(next(undefined)).toBe('/login')
     })
})
