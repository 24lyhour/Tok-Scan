/**
 * ABA PayWay Credentials on File (auto-payments) — the plain rules (no network, no secrets). Used
 * ONLY for tok-scan's own plan subscription (Plan & billing, tok-scan's ABA account), never for a
 * restaurant's guests. Docs: developer.payway.com.kh → Credentials on File (checked 2026-12-12).
 *
 * How it works: the FIRST payment is a normal purchase with `ctid` + `token_flag` CITR_FIX +
 * `frequency`; ABA saves the card / ABA account and posts its token (`pwt`) to the merchant's COF
 * callback. ABA never charges by itself: each later period tok-scan charges the token
 * (`payment-credential`, `token_flag` MITR_FIX) and checks the transaction as usual.
 *
 * ABA's pages disagree with each other in places (the hash orders, the callback's signature):
 * the orders below follow the endpoint pages and must be confirmed on ABA's sandbox.
 */
import { abaAmount, type AbaPurchaseFields } from './aba'

export const ABA_COF_PATHS = {
     /** A later period: tok-scan charges the saved token (JSON) */
     charge: '/api/payment-gateway/v3/purchase/payment-credential',
     /** The owner turns auto-renew off: the token is removed at ABA */
     remove: '/api/payment-credential/v3/token-management/remove-token',
     /** Save a card without paying: ABA answers with its card page (HTML) — the browser posts it */
     linkCard: '/api/payment-credential/v3/cof/link-card',
     /** Link an ABA account without paying: ABA answers with a QR / ABA Mobile link (JSON) */
     linkAccount: '/api/payment-credential/v3/aof/link-account',
     /** The callback never came (e.g. localhost): ask ABA for the token a link request made */
     tokenDetails: '/api/payment-credential/v3/token-management/get-token-details',
} as const

/**
 * Fixed amount, fixed schedule — a card saved WITH its first payment (CIT first, MIT after) — and
 * a card / ABA account LINKED without paying (flexible: charged later as an unscheduled MIT)
 */
export const ABA_COF_FLAGS = {
     first: 'CITR_FIX',
     later: 'MITR_FIX',
     link: 'CITI_FLEX',
     linkedLater: 'MITU_FLEX',
} as const

/** How a saved card / account came: with a first payment (fixed) or linked (flexible) */
export type AbaCofMethod = 'subscription' | 'linkCard' | 'linkAccount'

/** The flag a later charge is sent with */
export const laterFlag = (method: AbaCofMethod) =>
     method === 'subscription' ? ABA_COF_FLAGS.later : ABA_COF_FLAGS.linkedLater

/** ABA's schedules: 1W · 1M · 2M — no yearly, so auto-renew is for monthly plans only */
export const ABA_COF_MONTHLY = '1M'

/** What the customer saves: a card (Visa, Mastercard, UnionPay, JCB) or their ABA account */
export type AbaCofOption = 'cards' | 'abapay_deeplink'

/** `ctid` — ABA's id for the customer: 5–24 letters / digits. One per restaurant. */
export const abaCtid = (organizationId: number) => `tsorg${String(organizationId).padStart(4, '0')}`

export const isAbaCtid = (value: unknown): value is string =>
     typeof value === 'string' && /^[A-Za-z0-9]{5,24}$/.test(value)

/** The first payment's fields: a purchase plus the subscription's (ABA's COF purchase page) */
export type AbaSubscriptionFields = Omit<AbaPurchaseFields, 'google_pay_token'> & {
     ctid: string
     token_flag: string
     frequency: string
}

/** The order ABA signs the first (subscription) payment in */
export const ABA_SUBSCRIPTION_HASH_ORDER: readonly (keyof AbaSubscriptionFields)[] = [
     'req_time',
     'merchant_id',
     'tran_id',
     'amount',
     'items',
     'shipping',
     'ctid',
     'firstname',
     'lastname',
     'email',
     'phone',
     'type',
     'payment_option',
     'return_url',
     'cancel_url',
     'continue_success_url',
     'return_deeplink',
     'currency',
     'custom_fields',
     'return_params',
     'payout',
     'lifetime',
     'additional_params',
     'skip_success_page',
     'token_flag',
     'frequency',
]

export const subscriptionHashText = (f: AbaSubscriptionFields) =>
     ABA_SUBSCRIPTION_HASH_ORDER.map((k) => f[k]).join('')

/** A purchase made the first payment of a monthly subscription that saves `option` */
export function subscriptionFields(
     purchase: AbaPurchaseFields,
     input: { ctid: string; option: AbaCofOption },
): AbaSubscriptionFields {
     const { google_pay_token: _unused, ...rest } = purchase
     return {
          ...rest,
          payment_option: input.option,
          ctid: input.ctid,
          token_flag: ABA_COF_FLAGS.first,
          frequency: ABA_COF_MONTHLY,
     }
}

/** A later period's charge (`payment-credential`): the fields tok-scan sends (empty = not sent) */
export type AbaChargeFields = {
     request_time: string
     merchant_id: string
     tran_id: string
     amount: string
     currency: string
     items: string
     ctid: string
     pwt: string
     first_name: string
     last_name: string
     email: string
     phone: string
     purchase_type: string
     callback_url: string
     custom_fields: string
     return_params: string
     payout: string
     token_flag: string
     shipping_fee: string
}

export const ABA_CHARGE_HASH_ORDER: readonly (keyof AbaChargeFields)[] = [
     'request_time',
     'merchant_id',
     'tran_id',
     'amount',
     'currency',
     'items',
     'ctid',
     'pwt',
     'first_name',
     'last_name',
     'email',
     'phone',
     'purchase_type',
     'callback_url',
     'custom_fields',
     'return_params',
     'payout',
     'token_flag',
     'shipping_fee',
]

const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64')

export function chargeFields(input: {
     requestTime: string
     merchantId: string
     tranId: string
     amountUsd: number
     ctid: string
     pwt: string
     callbackUrl: string
     /** MITR_FIX (saved with a payment) · MITU_FLEX (linked) */
     tokenFlag?: string
}): AbaChargeFields {
     return {
          request_time: input.requestTime,
          merchant_id: input.merchantId,
          tran_id: input.tranId,
          amount: abaAmount(input.amountUsd),
          currency: 'USD',
          items: '',
          ctid: input.ctid,
          pwt: input.pwt,
          first_name: '',
          last_name: '',
          email: '',
          phone: '',
          purchase_type: 'purchase',
          callback_url: b64(input.callbackUrl),
          custom_fields: '',
          return_params: '',
          payout: '',
          token_flag: input.tokenFlag ?? ABA_COF_FLAGS.later,
          shipping_fee: '',
     }
}

export const chargeHashText = (f: AbaChargeFields) =>
     ABA_CHARGE_HASH_ORDER.map((k) => f[k]).join('')

/** The JSON body: the fields that have a value (the amount as a number), then the hash */
export function chargeBody(f: AbaChargeFields, hash: string): Record<string, string | number> {
     const body: Record<string, string | number> = {}
     for (const k of ABA_CHARGE_HASH_ORDER) {
          if (f[k] === '') continue
          body[k] = k === 'amount' ? Number(f[k]) : f[k]
     }
     body.hash = hash
     return body
}

/** remove-token signs merchant_id . ctid . request_time . pwt */
export const removeHashText = (
     merchantId: string,
     ctid: string,
     requestTime: string,
     pwt: string,
) => merchantId + ctid + requestTime + pwt

/** 0 removed · 1 active · 2 frozen */
export type AbaCredentialStatus = 'removed' | 'active' | 'frozen' | 'unknown'

/** What ABA's COF callback says was saved (`payment_credential`) */
export type AbaCredential = {
     ctid: string
     pwt: string
     status: AbaCredentialStatus
     /** Visa, MC, CUP, JCB, ABA ACCOUNT */
     type: string | null
     /** The last 4 digits of the card / account, when ABA sends them */
     last4: string | null
     expiresAt: string | null
     tranId: string | null
}

const text = (v: unknown) =>
     typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : ''
const obj = (v: unknown) =>
     v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null

const STATUS_BY_CODE: Record<string, AbaCredentialStatus> = {
     '0': 'removed',
     '1': 'active',
     '2': 'frozen',
}

/** Reads ABA's COF callback (its `payment_credential`, or the same fields at the top); null when it isn't one */
export function readCredential(body: unknown): AbaCredential | null {
     const top = obj(body)
     if (!top) return null
     const c = obj(top.payment_credential) ?? obj(obj(top.data)?.payment_credential) ?? top
     const ctid = text(c.ctid)
     const pwt = text(c.pwt)
     if (!isAbaCtid(ctid) || !pwt || pwt.length > 512) return null
     const digits = text(c.source_of_fund ?? c.masked_pan ?? c.account).replace(/\D/g, '')
     const expires = text(c.expired_at ?? c.expiry_date)
     const expiresAt = expires && !Number.isNaN(Date.parse(expires)) ? new Date(expires) : null
     return {
          ctid,
          pwt,
          status: STATUS_BY_CODE[text(c.status)] ?? 'unknown',
          type: text(c.type).slice(0, 30) || null,
          last4: digits.length >= 4 ? digits.slice(-4) : null,
          expiresAt: expiresAt ? expiresAt.toISOString() : null,
          tranId: text(top.tran_id ?? c.tran_id).slice(0, 20) || null,
     }
}

/**
 * Link card (multipart, posted by the owner's browser: ABA answers with its card page). Signed as
 * ABA's sample does: merchant_id · request_time · ctid · callback_url · request_id · token_flag ·
 * frequency · amount · currency · continue_success_url — frequency and amount are not sent for a
 * link and sign as "" (ABA's page lists them in the hash only: confirm on ABA's sandbox).
 */
export type AbaLinkCardFields = {
     request_id: string
     request_time: string
     merchant_id: string
     ctid: string
     token_flag: string
     currency: string
     callback_url: string
     continue_success_url: string
}

export function linkCardFields(input: {
     requestId: string
     requestTime: string
     merchantId: string
     ctid: string
     callbackUrl: string
     continueUrl: string
}): AbaLinkCardFields {
     return {
          request_id: input.requestId,
          request_time: input.requestTime,
          merchant_id: input.merchantId,
          ctid: input.ctid,
          token_flag: ABA_COF_FLAGS.link,
          currency: 'USD',
          callback_url: b64(input.callbackUrl),
          continue_success_url: b64(input.continueUrl),
     }
}

export const linkCardHashText = (f: AbaLinkCardFields) =>
     f.merchant_id +
     f.request_time +
     f.ctid +
     f.callback_url +
     f.request_id +
     f.token_flag +
     '' + // frequency
     '' + // amount
     f.currency +
     f.continue_success_url

/** Link account (JSON): merchant_id · request_time · ctid · return_deeplink · callback_url · request_id · token_flag · currency */
export type AbaLinkAccountFields = {
     request_id: string
     request_time: string
     merchant_id: string
     ctid: string
     return_deeplink: string
     token_flag: string
     currency: string
     callback_url: string
}

export function linkAccountFields(input: {
     requestId: string
     requestTime: string
     merchantId: string
     ctid: string
     callbackUrl: string
     /** Back to Plan & billing from ABA Mobile */
     returnUrl: string
}): AbaLinkAccountFields {
     return {
          request_id: input.requestId,
          request_time: input.requestTime,
          merchant_id: input.merchantId,
          ctid: input.ctid,
          return_deeplink: b64(
               JSON.stringify({ ios_scheme: input.returnUrl, android_scheme: input.returnUrl }),
          ),
          token_flag: ABA_COF_FLAGS.link,
          currency: 'USD',
          callback_url: b64(input.callbackUrl),
     }
}

export const linkAccountHashText = (f: AbaLinkAccountFields) =>
     f.merchant_id +
     f.request_time +
     f.ctid +
     f.return_deeplink +
     f.callback_url +
     f.request_id +
     f.token_flag +
     f.currency

/** Link account's QR and ABA Mobile link last this long (ABA's guide) */
export const ABA_LINK_ACCOUNT_MINUTES = 10

/**
 * Link account's answer (ABA's guide): `data.qr_string` (shown on a computer), `data.deeplink`
 * (opens ABA Mobile on a phone), `data.expire_in` (a Unix time in seconds — both stop working
 * then; 10 minutes when ABA doesn't say). Null when ABA sent neither.
 */
export function readLinkAccount(
     body: unknown,
     now = new Date(),
): { qrString: string; deeplink: string; expiresAt: string } | null {
     const top = obj(body)
     if (!top) return null
     const d = obj(top.data) ?? top
     const qrString = text(d.qr_string ?? d.qrString)
     const deeplink = text(d.deeplink ?? d.abapay_deeplink)
     if (!qrString && !deeplink) return null
     const expireIn = Number(d.expire_in)
     const expiresAt =
          Number.isFinite(expireIn) && expireIn * 1000 > now.getTime()
               ? new Date(expireIn * 1000)
               : new Date(now.getTime() + ABA_LINK_ACCOUNT_MINUTES * 60_000)
     return { qrString, deeplink, expiresAt: expiresAt.toISOString() }
}

/** Get token details: merchant_id · request_time · request_id */
export const tokenDetailsHashText = (f: {
     merchant_id: string
     request_time: string
     request_id: string
}) => f.merchant_id + f.request_time + f.request_id

/** A link request's id: 5–24 letters / digits, unique on our side */
export const linkRequestId = (organizationId: number, now: Date) =>
     `tsl${organizationId}x${now.getTime().toString(36)}`.slice(0, 24)

/** deeplink format   OS  */
export const deeplink_format = (url: string, type: 'ios' | 'android') => {
     const data: Record<string, string> = {}
     if (type === 'ios') {
          data.ios_scheme = url
     } else {
          data.android_scheme = url
     }
     return b64(JSON.stringify(data))
}
