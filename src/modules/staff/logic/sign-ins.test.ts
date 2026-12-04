import { describe, expect, it } from 'vitest'

import { closeSignIn, signInState } from './sign-ins'

const at = '2026-12-04T02:00:00Z'
const t = Date.parse(at)
const H = 3600_000

describe('signInState', () => {
     it('is open within the 12 h pass', () => {
          expect(signInState({ signedInAt: at }, t + 3 * H)).toEqual({
               signedOutAt: null,
               how: 'open',
          })
     })
     it('ends by itself when the pass ran out', () => {
          expect(signInState({ signedInAt: at }, t + 13 * H)).toEqual({
               signedOutAt: t + 12 * H,
               how: 'expired',
          })
     })
     it('keeps a saved sign-out', () => {
          expect(
               signInState(
                    { signedInAt: at, signedOutAt: '2026-12-04T09:00:00Z', endedHow: 'switched' },
                    t + 20 * H,
               ),
          ).toEqual({ signedOutAt: Date.parse('2026-12-04T09:00:00Z'), how: 'switched' })
     })
})

describe('closeSignIn', () => {
     it('closes now, as asked', () => {
          expect(closeSignIn(at, 'signedOut', t + H)).toEqual({
               signedOutAt: t + H,
               endedHow: 'signedOut',
          })
     })
     it('says expired when the pass had already run out', () => {
          expect(closeSignIn(at, 'switched', t + 15 * H)).toEqual({
               signedOutAt: t + 12 * H,
               endedHow: 'expired',
          })
     })
})
