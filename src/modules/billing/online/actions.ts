'use server'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import { findTableEntry } from '@/modules/ordering'
import {
     abaFakeMode,
     type CheckoutPaymentStatus,
     closeAbaTransaction,
     fakeSettle,
     guestPaymentsOf,
     loadAbaAccount,
} from '@/modules/payment-methods'
import { getPublicOrigin } from '@/modules/tenancy'
import type { TableSession } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { findGuestVisit } from '../server/guest-visit'
import { visitLink } from '../server/visit-link'
import type { BillingErrorCode } from '../validation/errors'
import { onlinePaySchema } from '../validation/billing.schema'
import { findPendingCheckout } from './server/checkout'
import { settleCheckout } from './server/settle'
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
            /** ABA's web checkout page (`checkout_qr_url`): where a phone goes to pay */
            pageUrl: string | null
            /** ABA Mobile's link, only when ABA gave no checkout page */
            deeplink: string | null
       }
     | Fail

/**
 * The guest's ABA KHQR (Module 4 spec §1, guide S08 → S09): the shared startCheckout asks ABA
 * PayWay for the QR and the ABA Mobile link. Returns this phone's private link to the bill, where
 * the QR shows and, once ABA confirms, the receipt — and the ABA Mobile link (opened at once on a
 * phone). Public: the table's QR link is the key.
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
          // After paying in ABA Mobile, back to this phone's bill (the receipt)
          returnUrl: new URL(
               `/r/${encodeURIComponent(org)}/t/${encodeURIComponent(table)}/bill?${new URLSearchParams({ k: key, ...(lang ? { lang } : {}), v: link })}`,
               await getPublicOrigin(),
          ).toString(),
     })
     if (!started.ok) return started
     // ABA's website guideline: its own web checkout, exactly as returned — not a custom app link
     const pageUrl = started.checkout.checkoutUrl || null
     return {
          ok: true,
          link,
          pageUrl,
          deeplink: pageUrl ? null : started.checkout.deeplink || null,
     }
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
 * "Change method" (guide S09): closes the QR at ABA first (a payment after that is rejected), then
 * asks ABA once more — paid just before → it is paid; else `cancelled` and the guest can pay
 * another way. When ABA can't be reached to close it, the QR stays pending (never given up while
 * it could still be paid).
 */
export async function cancelOnlinePayment(input: unknown): Promise<OnlineStatusResult> {
     const found = await guestVisit(input)
     if (!found.ok) return found
     const { payload } = found
     const checkout = await findPendingCheckout(payload, found.session.id)
     if (!checkout) return { ok: true, status: 'none' }
     const organizationId = relationId(checkout.tenant)
     const account = organizationId
          ? await loadAbaAccount(payload, organizationId, { any: true })
          : null
     if (!account || !(await closeAbaTransaction(account, checkout.tranId))) {
          return { ok: false, error: 'onlineFailed' }
     }
     const status = await settleCheckout(payload, checkout)
     if (status !== 'pending') return { ok: true, status }
     await payload.update({
          collection: 'checkout-payments',
          id: checkout.id,
          data: { status: 'cancelled' },
          depth: 0,
          overrideAccess: true,
     })
     return { ok: true, status: 'cancelled' }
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
