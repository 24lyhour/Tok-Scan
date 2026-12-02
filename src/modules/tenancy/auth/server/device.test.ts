import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: vi.fn() }))

const { readPass, signPass } = await import('./device')

const SECRET = 'test-secret'
const later = Math.floor(Date.now() / 1000) + 60
const pass = { k: 'member' as const, s: 7, b: 1, d: 'dev-1', x: later }

describe('signed passes', () => {
     it('reads back what was signed', () => {
          expect(readPass(SECRET, signPass(SECRET, pass))).toEqual(pass)
     })

     it('refuses a changed body, another secret, an expired pass or junk', () => {
          const token = signPass(SECRET, pass)
          const [, signature] = token.split('.')
          const forged = `${Buffer.from(JSON.stringify({ ...pass, s: 1 })).toString('base64url')}.${signature}`
          expect(readPass(SECRET, forged)).toBeNull()
          expect(readPass('other-secret', token)).toBeNull()
          expect(readPass(SECRET, signPass(SECRET, { ...pass, x: 1 }))).toBeNull()
          expect(readPass(SECRET, undefined)).toBeNull()
          expect(readPass(SECRET, 'a.b.c')).toBeNull()
     })
})
