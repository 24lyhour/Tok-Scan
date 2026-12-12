import 'server-only'

import type { AbaCheck, AbaPurchaseResult, AbaStatus } from '../logic/aba'

/**
 * FAKE ABA PayWay — local testing only (`ABA_FAKE=1` in .env, `yarn dev`). Nothing is sent to ABA:
 * Test connection passes, Pay gets a test QR, and the guest's QR card offers "Simulate payment" /
 * "Simulate decline". Never on in a production build (`next build` / Vercel), whatever .env says.
 */
export function abaFakeMode(): boolean {
     return (
          process.env.ABA_FAKE === '1' &&
          process.env.NODE_ENV !== 'production' &&
          process.env.VERCEL_ENV !== 'production'
     )
}

type FakeTransaction = { status: AbaStatus; amount: number }

/** The fake bank's transactions, kept in the dev server's memory (shared by its route handlers and actions) */
const store = ((
     globalThis as { __tokScanFakeAba?: Map<string, FakeTransaction> }
).__tokScanFakeAba ??= new Map<string, FakeTransaction>())

export function fakePurchase(tranId: string, amountUsd: number): AbaPurchaseResult {
     store.set(tranId, { status: 'pending', amount: amountUsd })
     return {
          ok: true,
          qrString: `TOK-SCAN FAKE KHQR (local test, no money) · ${tranId} · USD ${amountUsd.toFixed(2)}`,
          deeplink: '',
          checkoutUrl: null,
     }
}

export function fakeCheck(tranId: string): AbaCheck & { http: number } {
     const found = store.get(tranId)
     const status = found?.status ?? 'pending'
     return {
          status,
          amount: found?.amount ?? null,
          currency: 'USD',
          apv: status === 'approved' ? 'FAKE01' : null,
          message: `Fake ABA (local test) · ${status}`,
          http: 200,
     }
}

/** Close: a payment after it is rejected, as at ABA */
export function fakeClose(tranId: string): boolean {
     const found = store.get(tranId)
     if (found?.status === 'pending') store.set(tranId, { ...found, status: 'cancelled' })
     return true
}

/** "Simulate payment" / "Simulate decline" on the guest's QR card — only while it is pending */
export function fakeSettle(tranId: string, outcome: 'approved' | 'declined'): boolean {
     const found = store.get(tranId)
     if (!found || found.status !== 'pending') return false
     store.set(tranId, { ...found, status: outcome })
     return true
}

/**
 * A saved card charged for a later period (Credentials on File): approved at once — declined when
 * the saved token says so (`fakeToken(…, 'decline')`), to test a failed renewal
 */
export function fakeCharge(
     tranId: string,
     amountUsd: number,
     pwt: string,
): { sent: boolean; message: string } {
     const declined = pwt.includes('DECLINE')
     store.set(tranId, { status: declined ? 'declined' : 'approved', amount: amountUsd })
     return {
          sent: true,
          message: `Fake ABA (local test) · charge ${declined ? 'declined' : 'approved'}`,
     }
}

/** The token ABA would post after a first payment that saves the card (a test Visa ending 4242) */
export function fakeToken(ctid: string, outcome: 'ok' | 'decline' = 'ok') {
     return {
          ctid,
          pwt: `FAKEPWT${outcome === 'decline' ? 'DECLINE' : ''}${Date.now()}`,
          status: 'active' as const,
          type: 'Visa',
          last4: '4242',
          expiresAt: new Date(Date.UTC(new Date().getUTCFullYear() + 3, 0, 31)).toISOString(),
          tranId: null,
     }
}
