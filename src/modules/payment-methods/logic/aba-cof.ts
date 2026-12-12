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
} as const

/** Fixed amount, fixed schedule — the subscription's own flags (CIT first, MIT after) */
export const ABA_COF_FLAGS = { first: 'CITR_FIX', later: 'MITR_FIX' } as const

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
          token_flag: ABA_COF_FLAGS.later,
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
