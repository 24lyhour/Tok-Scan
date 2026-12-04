/**
 * Staff sign-ins (decided 2026-12-04), pure: how a PIN sign-in stands — still signed in, or ended
 * (and how). A sign-in nobody closed ends by itself when its 12 h pass runs out.
 */
import {
     SIGN_IN_HOURS,
     type SignOutKind,
} from '../collections/staff-sign-ins/constants'

const PASS_MS = SIGN_IN_HOURS * 3600_000

export type SignInState = { signedOutAt: number | null; how: SignOutKind | 'open' }

/** A sign-in as it stands now: its sign-out (saved, or its pass running out) */
export function signInState(
     row: { signedInAt: string; signedOutAt?: string | null; endedHow?: SignOutKind | null },
     now: number,
): SignInState {
     if (row.signedOutAt) {
          return { signedOutAt: Date.parse(row.signedOutAt), how: row.endedHow ?? 'signedOut' }
     }
     const end = Date.parse(row.signedInAt) + PASS_MS
     return now >= end ? { signedOutAt: end, how: 'expired' } : { signedOutAt: null, how: 'open' }
}

/** Closing an open sign-in now `how`: when, and how — the pass may have run out before */
export function closeSignIn(
     signedInAt: string,
     how: SignOutKind,
     now: number,
): { signedOutAt: number; endedHow: SignOutKind } {
     const end = Date.parse(signedInAt) + PASS_MS
     return now >= end
          ? { signedOutAt: end, endedHow: 'expired' }
          : { signedOutAt: now, endedHow: how }
}
