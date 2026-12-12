import 'server-only'

import { createHmac, randomBytes } from 'node:crypto'

import type { Payload } from 'payload'

import { ONLINE_PAYMENT_MINUTES } from '../collections/payment-methods/constants'
import {
     ABA_BASE,
     ABA_CHECKOUT_GATE,
     ABA_PATHS,
     type AbaCheck,
     type AbaPurchaseResult,
     abaMessage,
     abaReqTime,
     abaTranId,
     type AbaWebCheckout,
     checkHashText,
     purchaseFields,
     purchaseHashText,
     qrBody,
     qrFields,
     qrHashText,
     readCheck,
     readPurchase,
     readQr,
} from '../logic/aba'
import {
     ABA_COF_PATHS,
     ABA_LINK_ACCOUNT_MINUTES,
     type AbaCofOption,
     type AbaCredential,
     chargeBody,
     chargeFields,
     chargeHashText,
     linkAccountFields,
     linkAccountHashText,
     linkCardFields,
     linkCardHashText,
     readCredential,
     readLinkAccount,
     removeHashText,
     subscriptionFields,
     subscriptionHashText,
     tokenDetailsHashText,
} from '../logic/aba-cof'
import { abaFakeMode, fakeCharge, fakeCheck, fakeClose, fakePurchase } from './aba-fake'
import { decryptSecret } from './secret'

/** A restaurant's ABA PayWay account, ready to use (the key decrypted; `logger`: the server log) */
export type AbaAccount = {
     merchantId: string
     apiKey: string
     sandbox: boolean
     logger: Payload['logger']
}

/** HMAC-SHA512, base64 — how ABA PayWay signs every request */
export const abaHash = (text: string, apiKey: string) =>
     createHmac('sha512', apiKey).update(text, 'utf8').digest('base64')

const baseOf = (account: AbaAccount) => (account.sandbox ? ABA_BASE.sandbox : ABA_BASE.live)

/** Never wait on the bank more than this */
const TIMEOUT_MS = 15_000

/**
 * One line per request to ABA in the server log (Vercel → Logs, or the `yarn dev` terminal), to
 * follow a payment: what was asked, ABA's answer, how long it took. Never the API key, the hash or
 * the QR. A refused or failed request is a warning.
 */
function logAba(
     account: AbaAccount,
     call:
          | 'purchase'
          | 'qr'
          | 'check'
          | 'close'
          | 'charge'
          | 'remove'
          | 'link-card'
          | 'link-account'
          | 'token-details',
     tranId: string,
     started: number,
     answer: { failed: boolean } & Record<string, unknown>,
) {
     const { failed, ...rest } = answer
     account.logger[failed ? 'warn' : 'info']({
          msg: `ABA PayWay: ${call}`,
          tranId,
          merchantId: account.merchantId,
          sandbox: account.sandbox,
          ms: Date.now() - started,
          ...rest,
     })
}

/**
 * Which app ABA's link opens — its scheme and host only (`abamobilebank://ababank.com`), never the
 * payment data after them; false when ABA sent none
 */
export function appLinkTarget(link: string): string | false {
     if (!link) return false
     const match = /^([a-z][a-z0-9+.-]*:)(\/\/[^/?#]*)?/i.exec(link)
     return match ? `${match[1]}${match[2] ?? ''}` : 'unreadable'
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Network error')

async function readBody(response: Response): Promise<unknown> {
     const raw = await response.text()
     try {
          return JSON.parse(raw)
     } catch {
          return raw
     }
}

/**
 * The restaurant's ABA PayWay account — only when it is switched on (`active`) unless `any`;
 * null when not set up or its key can't be read. tok-scan's server only (the key never leaves it).
 */
export async function loadAbaAccount(
     payload: Payload,
     organizationId: number,
     { any = false }: { any?: boolean } = {},
): Promise<AbaAccount | null> {
     const { docs } = await payload.find({
          collection: 'payment-methods',
          where: {
               tenant: { equals: organizationId },
               provider: { equals: 'aba_payway' },
               ...(any ? {} : { active: { equals: true } }),
          },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
          showHiddenFields: true,
     })
     const row = docs[0]
     const apiKey = row?.apiKey ? decryptSecret(row.apiKey) : null
     if (!row || !apiKey) return null
     return {
          merchantId: row.merchantId,
          apiKey,
          sandbox: row.sandbox ?? true,
          logger: payload.logger,
     }
}

/** Is ABA PayWay switched on for this restaurant? (no key read) */
export async function abaIsOn(payload: Payload, organizationId: number): Promise<boolean> {
     const { totalDocs } = await payload.count({
          collection: 'payment-methods',
          where: {
               tenant: { equals: organizationId },
               provider: { equals: 'aba_payway' },
               active: { equals: true },
          },
          overrideAccess: true,
     })
     return totalDocs > 0
}

/** A new transaction id for ABA */
export const newAbaTranId = () => abaTranId(randomBytes(12))

/**
 * Creates the guest's payment at ABA: the ABA PAY link (opens ABA Mobile) and the KHQR (any
 * Bakong bank app), for `amountUsd`, living ONLINE_PAYMENT_MINUTES. ABA tells `callbackUrl`.
 */
export async function createAbaPurchase(
     account: AbaAccount,
     input: {
          tranId: string
          amountUsd: number
          items: { name: string; quantity: number; price: number }[]
          callbackUrl: string
          customFields?: Record<string, string>
          returnUrl?: string
     },
     now = new Date(),
): Promise<AbaPurchaseResult> {
     if (abaFakeMode()) return fakePurchase(input.tranId, input.amountUsd)
     const fields = purchaseFields({
          reqTime: abaReqTime(now),
          merchantId: account.merchantId,
          minutes: ONLINE_PAYMENT_MINUTES,
          ...input,
     })
     const form = new FormData()
     for (const [k, v] of Object.entries(fields)) if (v !== '') form.set(k, v)
     form.set('hash', abaHash(purchaseHashText(fields), account.apiKey))
     form.set('payment_gate', ABA_CHECKOUT_GATE)
     const started = Date.now()
     const asked = { amount: fields.amount, lifetimeMinutes: ONLINE_PAYMENT_MINUTES }
     try {
          const response = await fetch(baseOf(account) + ABA_PATHS.purchase, {
               method: 'POST',
               body: form,
               signal: AbortSignal.timeout(TIMEOUT_MS),
               cache: 'no-store',
          })
          const body = await readBody(response)
          const result: AbaPurchaseResult = response.ok
               ? readPurchase(body)
               : { ok: false, message: `${response.status} · ${abaMessage(body)}` }
          logAba(account, 'purchase', input.tranId, started, {
               ...asked,
               http: response.status,
               failed: !result.ok,
               ...(result.ok
                    ? {
                           qr: result.qrString !== '',
                           page: result.checkoutUrl !== null,
                           abaAppLink: appLinkTarget(result.deeplink),
                      }
                    : { message: result.message }),
          })
          return result
     } catch (error) {
          const message = errorText(error)
          logAba(account, 'purchase', input.tranId, started, {
               ...asked,
               http: null,
               failed: true,
               message,
          })
          return { ok: false, message }
     }
}

/**
 * A KHQR from ABA's QR Payment API (`generate-qr`, ABA's POS flow): the POS, customer display and
 * counter QR — the guest scans it with any bank app. Needs QR-on-API on the merchant profile and
 * the domain whitelisted; refused otherwise (the caller falls back to the Purchase API).
 */
export async function createAbaQr(
     account: AbaAccount,
     input: {
          tranId: string
          amountUsd: number
          items: { name: string; quantity: number; price: number }[]
          callbackUrl: string
          customFields?: Record<string, string>
     },
     now = new Date(),
): Promise<AbaPurchaseResult> {
     if (abaFakeMode()) return fakePurchase(input.tranId, input.amountUsd)
     const fields = qrFields({
          reqTime: abaReqTime(now),
          merchantId: account.merchantId,
          minutes: ONLINE_PAYMENT_MINUTES,
          ...input,
     })
     const body = qrBody(fields, abaHash(qrHashText(fields), account.apiKey))
     const started = Date.now()
     const asked = {
          amount: fields.amount,
          lifetimeMinutes: Number(fields.lifetime),
          api: 'generate-qr',
     }
     try {
          const response = await fetch(baseOf(account) + ABA_PATHS.generateQr, {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify(body),
               signal: AbortSignal.timeout(TIMEOUT_MS),
               cache: 'no-store',
          })
          const answer = await readBody(response)
          const result: AbaPurchaseResult = response.ok
               ? readQr(answer)
               : { ok: false, message: `${response.status} · ${abaMessage(answer)}` }
          logAba(account, 'qr', input.tranId, started, {
               ...asked,
               http: response.status,
               failed: !result.ok,
               ...(result.ok
                    ? { qr: true, abaAppLink: appLinkTarget(result.deeplink) }
                    : { message: result.message }),
          })
          return result
     } catch (error) {
          const message = errorText(error)
          logAba(account, 'qr', input.tranId, started, {
               ...asked,
               http: null,
               failed: true,
               message,
          })
          return { ok: false, message }
     }
}

/**
 * ABA's web checkout (its website guideline, decided 2026-12-10): the purchase signed here, sent
 * by the guest's browser through ABA's JS plugin — ABA's window then opens ABA Mobile on a phone, or
 * shows its QR on a computer. Nothing is sent to ABA from here; the hash, never the key, leaves
 * the server. `payment_option` abapay_khqr; back to the guest's bill by `continue_success_url`.
 */
export function signAbaWebCheckout(
     account: AbaAccount,
     input: {
          tranId: string
          amountUsd: number
          items: { name: string; quantity: number; price: number }[]
          callbackUrl: string
          customFields?: Record<string, string>
          returnUrl?: string
          /** Default abapay_khqr (ABA's QR / ABA Mobile); `cards`: ABA's card form */
          paymentOption?: 'abapay_khqr' | 'cards'
          /** Who pays — shown on ABA's card page and its receipt */
          customer?: { firstName: string; lastName: string; email: string; phone: string }
          /**
           * Credentials on File (tok-scan's plan subscription only): this first payment also saves
           * the card / ABA account under `ctid` for monthly charges (CITR_FIX, 1M)
           */
          subscription?: { ctid: string; option: AbaCofOption }
     },
     now = new Date(),
): AbaWebCheckout {
     const { subscription, ...purchase } = input
     const base = purchaseFields({
          reqTime: abaReqTime(now),
          merchantId: account.merchantId,
          minutes: ONLINE_PAYMENT_MINUTES,
          ...purchase,
          paymentOption: purchase.paymentOption ?? 'abapay_khqr',
     })
     const fields: Record<string, string> = subscription
          ? subscriptionFields(base, subscription)
          : base
     const signed: Record<string, string> = {}
     // ABA's plugin writes each value into value='…': an apostrophe would break its form
     for (const [k, v] of Object.entries(fields)) if (v !== '') signed[k] = v.replace(/'/g, '%27')
     const all = { ...fields, ...signed }
     signed.hash = abaHash(
          subscription
               ? subscriptionHashText(all as ReturnType<typeof subscriptionFields>)
               : purchaseHashText(all as typeof base),
          account.apiKey,
     )
     // Not signed (ABA's sample): the Checkout service
     signed.payment_gate = ABA_CHECKOUT_GATE
     account.logger.info({
          msg: 'ABA PayWay: web checkout signed',
          tranId: input.tranId,
          merchantId: account.merchantId,
          sandbox: account.sandbox,
          amount: base.amount,
          option: fields.payment_option,
          saves: Boolean(subscription),
     })
     return { formUrl: baseOf(account) + ABA_PATHS.purchase, fields: signed }
}

/**
 * Credentials on File: charges a saved card / ABA account for a later period (tok-scan's plan
 * subscription — never a guest). The answer is only logged: like every payment, it counts once
 * check-transaction says approved.
 */
export async function chargeAbaCredential(
     account: AbaAccount,
     input: {
          tranId: string
          ctid: string
          pwt: string
          amountUsd: number
          callbackUrl: string
          /** MITR_FIX (saved with a first payment, the default) · MITU_FLEX (linked) */
          tokenFlag?: string
     },
     now = new Date(),
): Promise<{ sent: boolean; message: string }> {
     if (abaFakeMode()) return fakeCharge(input.tranId, input.amountUsd, input.pwt)
     const fields = chargeFields({
          requestTime: abaReqTime(now),
          merchantId: account.merchantId,
          ...input,
     })
     const started = Date.now()
     try {
          const response = await fetch(baseOf(account) + ABA_COF_PATHS.charge, {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify(
                    chargeBody(fields, abaHash(chargeHashText(fields), account.apiKey)),
               ),
               signal: AbortSignal.timeout(TIMEOUT_MS),
               cache: 'no-store',
          })
          const message = abaMessage(await readBody(response))
          logAba(account, 'charge', input.tranId, started, {
               amount: fields.amount,
               http: response.status,
               failed: !response.ok,
               message,
          })
          return { sent: response.ok, message }
     } catch (error) {
          const message = errorText(error)
          logAba(account, 'charge', input.tranId, started, { http: null, failed: true, message })
          return { sent: false, message }
     }
}

/** Credentials on File: removes a saved card / ABA account at ABA (auto-renew turned off) */
export async function removeAbaCredential(
     account: AbaAccount,
     input: { ctid: string; pwt: string },
     now = new Date(),
): Promise<boolean> {
     if (abaFakeMode()) return true
     const requestTime = abaReqTime(now)
     const started = Date.now()
     try {
          const response = await fetch(baseOf(account) + ABA_COF_PATHS.remove, {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({
                    request_time: requestTime,
                    merchant_id: account.merchantId,
                    ctid: input.ctid,
                    pwt: input.pwt,
                    hash: abaHash(
                         removeHashText(account.merchantId, input.ctid, requestTime, input.pwt),
                         account.apiKey,
                    ),
               }),
               signal: AbortSignal.timeout(TIMEOUT_MS),
               cache: 'no-store',
          })
          logAba(account, 'remove', input.ctid, started, {
               http: response.status,
               failed: !response.ok,
               ...(response.ok ? {} : { message: abaMessage(await readBody(response)) }),
          })
          return response.ok
     } catch (error) {
          logAba(account, 'remove', input.ctid, started, {
               http: null,
               failed: true,
               message: errorText(error),
          })
          return false
     }
}

/** Asks ABA how a transaction stands — the only proof of payment tok-scan trusts */
export async function checkAbaTransaction(
     account: AbaAccount,
     tranId: string,
     now = new Date(),
): Promise<AbaCheck & { http: number | null }> {
     if (abaFakeMode()) return fakeCheck(tranId)
     const reqTime = abaReqTime(now)
     const started = Date.now()
     try {
          const response = await fetch(baseOf(account) + ABA_PATHS.check, {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({
                    req_time: reqTime,
                    merchant_id: account.merchantId,
                    tran_id: tranId,
                    hash: abaHash(
                         checkHashText(reqTime, account.merchantId, tranId),
                         account.apiKey,
                    ),
               }),
               signal: AbortSignal.timeout(TIMEOUT_MS),
               cache: 'no-store',
          })
          const check = { ...readCheck(await readBody(response)), http: response.status }
          logAba(account, 'check', tranId, started, {
               http: check.http,
               status: check.status,
               amount: check.amount,
               currency: check.currency,
               message: check.message,
               failed: !response.ok || check.status === 'unknown',
          })
          return check
     } catch (error) {
          const message = errorText(error)
          logAba(account, 'check', tranId, started, { http: null, failed: true, message })
          return {
               status: 'unknown',
               amount: null,
               currency: null,
               apv: null,
               message,
               http: null,
          }
     }
}

/**
 * Closes a transaction at ABA (guest's Change method): its QR then takes no payment — one paid
 * anyway is rejected or reversed by ABA. True when ABA answered 200.
 */
export async function closeAbaTransaction(
     account: AbaAccount,
     tranId: string,
     now = new Date(),
): Promise<boolean> {
     if (abaFakeMode()) return fakeClose(tranId)
     const reqTime = abaReqTime(now)
     const started = Date.now()
     try {
          const response = await fetch(baseOf(account) + ABA_PATHS.close, {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({
                    req_time: reqTime,
                    merchant_id: account.merchantId,
                    tran_id: tranId,
                    hash: abaHash(
                         checkHashText(reqTime, account.merchantId, tranId),
                         account.apiKey,
                    ),
               }),
               signal: AbortSignal.timeout(TIMEOUT_MS),
               cache: 'no-store',
          })
          logAba(account, 'close', tranId, started, {
               http: response.status,
               failed: !response.ok,
               ...(response.ok ? {} : { message: abaMessage(await readBody(response)) }),
          })
          return response.ok
     } catch (error) {
          logAba(account, 'close', tranId, started, {
               http: null,
               failed: true,
               message: errorText(error),
          })
          return false
     }
}

/**
 * Link card (Credentials on File, tok-scan's plan subscription only): the signed form the owner's
 * browser posts to ABA (multipart, top-level — never in a frame). ABA answers with its own card
 * page: card number, expiry, CVV, 3-D Secure — tok-scan never sees them. ABA then sends the token
 * to `callbackUrl` and the owner back to `continueUrl`. Nothing is charged.
 */
export function signAbaLinkCard(
     account: AbaAccount,
     input: { ctid: string; requestId: string; callbackUrl: string; continueUrl: string },
     now = new Date(),
): AbaWebCheckout {
     const fields = linkCardFields({
          requestTime: abaReqTime(now),
          merchantId: account.merchantId,
          ...input,
     })
     account.logger.info({
          msg: 'ABA PayWay: link card signed',
          requestId: input.requestId,
          merchantId: account.merchantId,
          sandbox: account.sandbox,
     })
     return {
          formUrl: baseOf(account) + ABA_COF_PATHS.linkCard,
          fields: { ...fields, hash: abaHash(linkCardHashText(fields), account.apiKey) },
     }
}

/**
 * Link account: ABA answers with a QR (scanned in ABA Mobile on a computer) and an ABA Mobile link
 * (on a phone). The owner approves in ABA Mobile; ABA then sends the token to `callbackUrl`.
 */
export async function linkAbaAccount(
     account: AbaAccount,
     input: { ctid: string; requestId: string; callbackUrl: string; returnUrl: string },
     now = new Date(),
): Promise<
     | { ok: true; qrString: string; deeplink: string; expiresAt: string }
     | { ok: false; message: string }
> {
     // Local fake bank: a pretend QR (the owner then simulates ABA Mobile's approval)
     if (abaFakeMode())
          return {
               ok: true,
               qrString: `FAKE-ABA-LINK-${input.requestId}`,
               deeplink: '',
               expiresAt: new Date(now.getTime() + ABA_LINK_ACCOUNT_MINUTES * 60_000).toISOString(),
          }
     const fields = linkAccountFields({
          requestTime: abaReqTime(now),
          merchantId: account.merchantId,
          ...input,
     })
     const started = Date.now()
     try {
          const response = await fetch(baseOf(account) + ABA_COF_PATHS.linkAccount, {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({
                    ...fields,
                    hash: abaHash(linkAccountHashText(fields), account.apiKey),
               }),
               signal: AbortSignal.timeout(TIMEOUT_MS),
               cache: 'no-store',
          })
          const body = await readBody(response)
          const link = response.ok ? readLinkAccount(body, now) : null
          const message = abaMessage(body)
          logAba(account, 'link-account', input.requestId, started, {
               http: response.status,
               failed: !link,
               ...(link ? {} : { message }),
          })
          return link ? { ok: true, ...link } : { ok: false, message }
     } catch (error) {
          const message = errorText(error)
          logAba(account, 'link-account', input.requestId, started, {
               http: null,
               failed: true,
               message,
          })
          return { ok: false, message }
     }
}

/**
 * Get token details: the token a link request saved, asked of ABA when its callback hasn't come
 * (a lost callback, or a local server ABA can't reach). Null: not saved (yet), or no answer.
 */
export async function abaTokenDetails(
     account: AbaAccount,
     requestId: string,
     now = new Date(),
): Promise<AbaCredential | null> {
     if (abaFakeMode()) return null
     const fields = {
          request_time: abaReqTime(now),
          request_id: requestId,
          merchant_id: account.merchantId,
     }
     const started = Date.now()
     try {
          const response = await fetch(baseOf(account) + ABA_COF_PATHS.tokenDetails, {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({
                    ...fields,
                    hash: abaHash(tokenDetailsHashText(fields), account.apiKey),
               }),
               signal: AbortSignal.timeout(TIMEOUT_MS),
               cache: 'no-store',
          })
          const body = await readBody(response)
          const credential = response.ok ? readCredential(body) : null
          logAba(account, 'token-details', requestId, started, {
               http: response.status,
               failed: !response.ok,
               found: Boolean(credential),
          })
          return credential
     } catch (error) {
          logAba(account, 'token-details', requestId, started, {
               http: null,
               failed: true,
               message: errorText(error),
          })
          return null
     }
}
