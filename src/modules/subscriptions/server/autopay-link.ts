import 'server-only'

import type { Payload } from 'payload'

import {
     abaCtid,
     abaFakeMode,
     type AbaWebCheckout,
     linkAbaAccount,
     linkRequestId,
     signAbaLinkCard,
} from '@/modules/payment-methods'
import { getPublicOrigin } from '@/modules/tenancy'
import type { Organization } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { linkableAutoRenew } from '../logic/billing'
import { savingCard } from './autopay-store'
import { nextPeriodOf, PLAN_ABA_CALLBACK_PATH, subscriptionOf } from './invoices'
import { tokscanAbaAccount } from './tokscan-aba'

/** Back on Plan & billing after ABA's page (the page then waits for the token) */
export const LINKED_PARAM = 'linked'

/** ABA's "Done" after linking a card comes here (its continue_success_url) */
export const LINKED_RETURN_PATH = '/payway/linked'

/**
 * GET /payway/linked: ABA's card page is shown inside ABA's own window (its JS plugin), so its
 * "Done" opens this address there — this page takes the whole tab (never the frame) back to Plan &
 * billing, which then waits for ABA's token. Same origin as the tab: allowed to move it.
 */
export function linkedReturn(): Response {
     const to = `${APP_ROUTES.settingsBilling}?${LINKED_PARAM}=1`
     const html = `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>tok-scan</title><script>(window.top||window).location.replace(${JSON.stringify(to)})</script><a href="${to}">tok-scan</a>`
     return new Response(html, {
          headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
     })
}

/**
 * "Set up auto-renew" without paying now (ABA Credentials on File — tok-scan's plan subscription
 * only), for a plan still running whose next period is monthly (this plan, or the booked change):
 * - `linkCard`: the signed Link card form, which the owner's browser posts through ABA's JS plugin
 *   (#aba_merchant_request → aba_webservice): ABA's card page opens in ABA's own window over
 *   tok-scan and takes the card and its 3-D Secure code; Done → /payway/linked;
 * - `linkAccount`: ABA's QR (computer) / ABA Mobile link (phone) — approved in ABA Mobile.
 * Either way ABA sends the token to the plan callback (or Get token details finds it), and auto-
 * renew turns on: the monthly price is charged before each period ends. Local fake bank: no
 * form (the page shows a pretend card page) and a pretend QR.
 */
export async function startAutoRenewLink(
     payload: Payload,
     organization: Organization,
     method: 'linkCard' | 'linkAccount',
     now = new Date(),
): Promise<
     | { ok: true; method: 'linkCard'; web: AbaWebCheckout | null }
     | { ok: true; method: 'linkAccount'; qrString: string; deeplink: string; expiresAt: string }
     | { ok: false; error: 'abaOff' | 'abaFailed' | 'autoRenewMonthly' }
> {
     const account = await tokscanAbaAccount(payload)
     if (!account) return { ok: false, error: 'abaOff' }
     // For the next period's plan: the booked change, else this plan again
     const next = await nextPeriodOf(payload, organization.id)
     const linkable = linkableAutoRenew(subscriptionOf(organization), now, next?.invoice ?? null)
     if (!linkable) return { ok: false, error: 'autoRenewMonthly' }

     const origin = await getPublicOrigin()
     const ctid = abaCtid(organization.id)
     const requestId = linkRequestId(organization.id, now)
     const callbackUrl = new URL(PLAN_ABA_CALLBACK_PATH, origin).toString()
     const back = new URL(APP_ROUTES.settingsBilling, origin)
     back.searchParams.set(LINKED_PARAM, '1')
     // ABA's Done opens this inside ABA's window: a page that moves the whole tab back
     const done = new URL(LINKED_RETURN_PATH, origin).toString()

     if (method === 'linkCard') {
          const web = abaFakeMode()
               ? null
               : signAbaLinkCard(account, { ctid, requestId, callbackUrl, continueUrl: done }, now)
          await savingCard(payload, {
               organizationId: organization.id,
               ctid,
               method,
               requestId,
               ...linkable,
          })
          return { ok: true, method, web }
     }

     const link = await linkAbaAccount(
          account,
          { ctid, requestId, callbackUrl, returnUrl: back.toString() },
          now,
     )
     if (!link.ok) return { ok: false, error: 'abaFailed' }
     await savingCard(payload, {
          organizationId: organization.id,
          ctid,
          method,
          requestId,
          ...linkable,
     })
     return {
          ok: true,
          method,
          qrString: link.qrString,
          deeplink: link.deeplink,
          expiresAt: link.expiresAt,
     }
}
