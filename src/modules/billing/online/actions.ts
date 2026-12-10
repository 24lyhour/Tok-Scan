'use server'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import { findTableEntry } from '@/modules/ordering'
import {
     abaFakeMode,
     type AbaWebCheckout,
     type CheckoutPaymentStatus,
     fakeSettle,
     guestPaymentsOf,
} from '@/modules/payment-methods'
import { getPublicOrigin } from '@/modules/tenancy'
import type { TableSession } from '@/payload-types'

import { findGuestVisit } from '../server/guest-visit'
import { visitLink } from '../server/visit-link'
import type { BillingErrorCode } from '../validation/errors'
import { onlinePaySchema } from '../validation/billing.schema'
import { findPendingCheckout } from './server/checkout'
import { giveUpCheckout, settleCheckout } from './server/settle'
import { startCheckout } from './server/start'

type Fail = { ok: false; error: BillingErrorCode }

/** The guest's table (its QR link is the key) and the visit this phone looks at */
async function guestVisit(input: unknown): Promise<
     | {
            ok: true
            payload: Payload
            entry: Extract<Awaited<ReturnType<typeof findTableEntry>>, { kind: 'ok' }>
            session: TableSession
            ref: { org: string; table: string; key: string; lang?: string }
            method: 'khqr'
       }
     | Fail
> {
     const parsed = onlinePaySchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'invalidTable' }
     const payload = await getPayload({ config })
     const { org, table, key, v } = parsed.data
     const entry = await findTableEntry(payload, { orgSlug: org, label: table, key })
     if (entry.kind !== 'ok') return { ok: false, error: 'invalidTable' }
     const session = await findGuestVisit(payload, entry, v)
     if (!session) return { ok: false, error: 'nothingToPay' }
     return {
          ok: true,
          payload,
          entry,
          session,
          ref: { org, table, key, lang: parsed.data.lang },
          method: parsed.data.method ?? 'khqr',
     }
}

export type StartOnlineResult =
     | {
            ok: true
            link: string
            /**
             * ABA's web checkout (its website guideline): the guest's browser opens ABA's window with
             * it (ABA's JS plugin). Null: a QR to show instead (the local fake bank, or a QR the
             * cashier already showed for this bill)
             */
            web: AbaWebCheckout | null
       }
     | Fail

/**
 * The guest's ABA KHQR (Module 4 spec §1, guide S08 → S09), on ABA's website guideline (decided
 * 2026-12-10): the shared startCheckout saves the payment and signs it; the guest's browser opens
 * ABA's own checkout window with it — ABA Mobile on a phone, ABA's QR on a computer — and ABA
 * sends the guest back to this bill. Returns this phone's private link to the bill too. Public: the
 * table's QR link is the key.
 */
export async function startOnlinePayment(input: unknown): Promise<StartOnlineResult> {
     const found = await guestVisit(input)
     if (!found.ok) return found
     const { payload, entry, session } = found
     const link = visitLink(payload.secret, session.id)
     if (!guestPaymentsOf(entry.organization)[found.method])
          return { ok: false, error: 'methodOff' }
     const { org, table, key, lang } = found.ref
     const started = await startCheckout(payload, {
          organization: entry.organization,
          outlet: entry.outlet,
          session,
          tableLabel: entry.table.label,
          source: 'guest',
          // The local fake bank has no window: its QR shows on the bill
          flow: abaFakeMode() ? 'qr' : 'web',
          // After paying, ABA sends the guest back to this phone's bill (the receipt)
          returnUrl: new URL(
               `/r/${encodeURIComponent(org)}/t/${encodeURIComponent(table)}/bill?${new URLSearchParams({ k: key, ...(lang ? { lang } : {}), v: link })}`,
               await getPublicOrigin(),
          ).toString(),
     })
     if (!started.ok) return started
     return { ok: true, link, web: started.web }
}

export type OnlineStatusResult = { ok: true; status: CheckoutPaymentStatus | 'none' } | Fail

/**
 * The guest's waiting screen asks every few seconds: has the bank confirmed? (ABA's callback
 * settles it too — whichever comes first.)
 */
export async function checkOnlinePayment(input: unknown): Promise<OnlineStatusResult> {
     const found = await guestVisit(input)
     if (!found.ok) return found
     const checkout = await findPendingCheckout(found.payload, found.session.id)
     if (!checkout) return { ok: true, status: 'none' }
     return { ok: true, status: await settleCheckout(found.payload, checkout) }
}

/**
 * "Change method" (guide S09): the payment is given up — closed at ABA first (a payment after that
 * is rejected; a web checkout ABA never saw has nothing to close), then asked once more: paid just
 * before → it is paid; else `cancelled` and the guest can pay another way. When ABA can't be
 * reached to close it, it stays pending (never given up while it could still be paid).
 */
export async function cancelOnlinePayment(input: unknown): Promise<OnlineStatusResult> {
     const found = await guestVisit(input)
     if (!found.ok) return found
     const checkout = await findPendingCheckout(found.payload, found.session.id)
     if (!checkout) return { ok: true, status: 'none' }
     const status = await giveUpCheckout(found.payload, checkout)
     if (status === 'unreachable') return { ok: false, error: 'onlineFailed' }
     return { ok: true, status }
}

/**
 * LOCAL TESTING ONLY (fake ABA, `ABA_FAKE=1`; refused otherwise): the guest's QR card "Simulate
 * payment" / "Simulate decline" — the fake bank approves or declines it, then it is settled exactly
 * as a real confirmation would be.
 */
export async function simulateOnlinePayment(
     input: unknown,
     outcome: 'approved' | 'declined',
): Promise<OnlineStatusResult> {
     if (!abaFakeMode()) return { ok: false, error: 'generic' }
     const found = await guestVisit(input)
     if (!found.ok) return found
     const checkout = await findPendingCheckout(found.payload, found.session.id)
     if (!checkout) return { ok: true, status: 'none' }
     fakeSettle(checkout.tranId, outcome === 'approved' ? 'approved' : 'declined')
     return { ok: true, status: await settleCheckout(found.payload, checkout) }
}
