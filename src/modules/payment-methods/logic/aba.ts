/**
 * ABA PayWay — the plain rules (no network, no secrets): URLs, request time, transaction ids,
 * the text each request signs, and reading the answers. Docs: developer.payway.com.kh
 * (checked 2026-12-07: Purchase, Check transaction).
 */

export const ABA_BASE = {
     sandbox: 'https://checkout-sandbox.payway.com.kh',
     live: 'https://checkout.payway.com.kh',
} as const

export const ABA_PATHS = {
     purchase: '/api/payment-gateway/v1/payments/purchase',
     /** QR Payment API (QR-on-API, enabled per merchant): the POS / customer display's QR */
     generateQr: '/api/payment-gateway/v1/payments/generate-qr',
     /** Real time, last 7 days, 600 / s — not transaction-detail (10 / min, not real time) */
     check: '/api/payment-gateway/v1/payments/check-transaction-2',
     /** After it, the QR takes no payment (a late one is rejected; no callback) */
     close: '/api/payment-gateway/v1/payments/close-transaction',
} as const

/** `req_time`: UTC as YYYYMMDDHHmmss */
export function abaReqTime(now: Date): string {
     return now.toISOString().replace(/[-:T]/g, '').slice(0, 14)
}

const TRAN_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

/** `tran_id` (≤ 20 characters): "TS" + 12 random letters / digits — no symbols, easy to read */
export function abaTranId(random: Uint8Array): string {
     return `TS${[...random.slice(0, 12)].map((b) => TRAN_ALPHABET[b % TRAN_ALPHABET.length]).join('')}`
}

/** Amounts as ABA expects them: dollars with 2 decimals */
export const abaAmount = (usd: number) => usd.toFixed(2)

/** The purchase fields tok-scan sends (empty = not sent) */
export type AbaPurchaseFields = {
     req_time: string
     merchant_id: string
     tran_id: string
     amount: string
     items: string
     shipping: string
     firstname: string
     lastname: string
     email: string
     phone: string
     type: string
     payment_option: string
     return_url: string
     cancel_url: string
     continue_success_url: string
     return_deeplink: string
     currency: string
     custom_fields: string
     return_params: string
     payout: string
     lifetime: string
     additional_params: string
     google_pay_token: string
     skip_success_page: string
}

/** The order ABA signs a purchase in (its PHP sample: every field, empty ones as "") */
export const ABA_PURCHASE_HASH_ORDER: readonly (keyof AbaPurchaseFields)[] = [
     'req_time',
     'merchant_id',
     'tran_id',
     'amount',
     'items',
     'shipping',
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
     'google_pay_token',
     'skip_success_page',
]

/**
 * `payment_gate` 0: the Checkout service, when the merchant profile also has ABA's QR Payment API
 * (ABA's e-commerce checklist). Sent with every purchase; not part of the hash (ABA's sample,
 * checked 2026-12-10)
 */
export const ABA_CHECKOUT_GATE = '0'

/** The text a purchase signs */
export const purchaseHashText = (f: AbaPurchaseFields) =>
     ABA_PURCHASE_HASH_ORDER.map((k) => f[k]).join('')

/** The text a check-transaction (and a close-transaction) signs */
export const checkHashText = (reqTime: string, merchantId: string, tranId: string) =>
     reqTime + merchantId + tranId

const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64')

/** `items`: description only (ABA doesn't price from it), at most 50 lines, Base64 JSON */
const itemsField = (items: { name: string; quantity: number; price: number }[]) =>
     items.length
          ? b64(
                 asciiJson(
                      items.slice(0, 50).map((item) => ({
                           ...item,
                           price: Math.round(item.price * 100) / 100,
                      })),
                 ),
            )
          : ''

/**
 * JSON as ABA's PHP sample makes it (`json_encode`): every non-ASCII letter written as \uXXXX, so
 * a Khmer or Chinese item / branch name reads the same in ABA Mobile whatever text decoding it uses
 */
export const asciiJson = (value: unknown) =>
     JSON.stringify(value).replace(
          /[\u007f-￿]/g,
          (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
     )

/**
 * How a purchase is taken: `abapay_khqr_deeplink` — tok-scan's server asks, ABA answers with the
 * KHQR to show (POS, customer display); `abapay_khqr` — ABA's web checkout, sent by the guest's
 * browser through ABA's JS plugin (ABA's website guideline, decided 2026-12-10); `cards` — ABA's
 * web checkout on its card form (Visa, Mastercard, UnionPay, JCB)
 */
export type AbaPaymentOption = 'abapay_khqr_deeplink' | 'abapay_khqr' | 'cards'

/**
 * A payment: KHQR (any Bakong bank app) and ABA Mobile, in USD, living `minutes`. ABA confirms to
 * `callbackUrl` (base64, as its docs ask).
 */
export function purchaseFields(input: {
     reqTime: string
     merchantId: string
     tranId: string
     amountUsd: number
     items: { name: string; quantity: number; price: number }[]
     callbackUrl: string
     minutes: number
     /** Shown with the transaction in the owner's ABA portal (list, details, export), e.g. branch + table */
     customFields?: Record<string, string>
     /**
      * The guest's bill page — where ABA sends them once paid: from ABA Mobile (`return_deeplink`,
      * which ABA's guideline asks for: Base64 JSON with `ios_scheme` and `android_scheme`; tok-scan
      * has no app, so the bill's https link for both) and from ABA's payment page
      * (`checkout_qr_url` → `continue_success_url`)
      */
     returnUrl?: string
     /** Default abapay_khqr_deeplink (tok-scan shows the QR) */
     paymentOption?: AbaPaymentOption
     /** Who pays (a card payment: ABA's checkout guide asks the merchant's page for them) */
     customer?: { firstName: string; lastName: string; email: string; phone: string }
}): AbaPurchaseFields {
     const paymentOption = input.paymentOption ?? 'abapay_khqr_deeplink'
     return {
          req_time: input.reqTime,
          merchant_id: input.merchantId,
          tran_id: input.tranId,
          amount: abaAmount(input.amountUsd),
          items: itemsField(input.items),
          shipping: '',
          // ABA's limits: names 20, email 50, phone 20
          firstname: input.customer?.firstName.slice(0, 20) ?? '',
          lastname: input.customer?.lastName.slice(0, 20) ?? '',
          email: input.customer?.email.slice(0, 50) ?? '',
          phone: input.customer?.phone.replace(/\s/g, '').slice(0, 20) ?? '',
          type: 'purchase',
          payment_option: paymentOption,
          return_url: b64(input.callbackUrl),
          cancel_url: '',
          // ABA's own payment page (checkout_qr_url) sends the guest back to their bill when paid
          continue_success_url: input.returnUrl ?? '',
          // ABA Mobile's way back — the app flow only (ABA's web checkout returns by continue_success_url)
          return_deeplink:
               input.returnUrl && paymentOption === 'abapay_khqr_deeplink'
                    ? b64(
                           JSON.stringify({
                                ios_scheme: input.returnUrl,
                                android_scheme: input.returnUrl,
                           }),
                      )
                    : '',
          currency: 'USD',
          custom_fields: input.customFields ? b64(asciiJson(input.customFields)) : '',
          return_params: '',
          payout: '',
          lifetime: String(input.minutes),
          additional_params: '',
          google_pay_token: '',
          skip_success_page: '',
     }
}

/**
 * The QR Payment API's request (`generate-qr`, ABA's POS flow — decided 2026-12-11: the POS,
 * customer display and counter QR use it; the guest's own phone uses the Purchase API). JSON;
 * `amount` and `lifetime` are numbers in the body and their plain text in the hash.
 */
export type AbaQrFields = {
     req_time: string
     merchant_id: string
     tran_id: string
     amount: string
     items: string
     first_name: string
     last_name: string
     email: string
     phone: string
     purchase_type: string
     payment_option: string
     callback_url: string
     return_deeplink: string
     currency: string
     custom_fields: string
     return_params: string
     payout: string
     lifetime: string
     qr_image_template: string
}

/** The order ABA signs a generate-qr request in (confirmed by ABA, 2026-12-11) */
export const ABA_QR_HASH_ORDER: readonly (keyof AbaQrFields)[] = [
     'req_time',
     'merchant_id',
     'tran_id',
     'amount',
     'items',
     'first_name',
     'last_name',
     'email',
     'phone',
     'purchase_type',
     'payment_option',
     'callback_url',
     'return_deeplink',
     'currency',
     'custom_fields',
     'return_params',
     'payout',
     'lifetime',
     'qr_image_template',
]

/** ABA's QR image template (one of template1 … template5_color; tok-scan draws `qrString` itself) */
export const ABA_QR_TEMPLATE = 'template3_color'

/** The fewest minutes ABA lets a QR live */
const ABA_QR_MIN_MINUTES = 3

/** A KHQR for the POS / customer display: USD, `abapay_khqr` (any Bakong bank app), `minutes` long */
export function qrFields(input: {
     reqTime: string
     merchantId: string
     tranId: string
     amountUsd: number
     items: { name: string; quantity: number; price: number }[]
     callbackUrl: string
     minutes: number
     customFields?: Record<string, string>
}): AbaQrFields {
     return {
          req_time: input.reqTime,
          merchant_id: input.merchantId,
          tran_id: input.tranId,
          // A plain number (13, 6.5): the JSON body's number and the hash's text agree
          amount: String(Math.round(input.amountUsd * 100) / 100),
          items: itemsField(input.items),
          first_name: '',
          last_name: '',
          email: '',
          phone: '',
          purchase_type: 'purchase',
          payment_option: 'abapay_khqr',
          callback_url: b64(input.callbackUrl),
          return_deeplink: '',
          currency: 'USD',
          custom_fields: input.customFields ? b64(asciiJson(input.customFields)) : '',
          return_params: '',
          payout: '',
          lifetime: String(Math.max(ABA_QR_MIN_MINUTES, Math.round(input.minutes))),
          qr_image_template: ABA_QR_TEMPLATE,
     }
}

/** The text a generate-qr request signs (unused fields are empty: they add nothing) */
export const qrHashText = (f: AbaQrFields) => ABA_QR_HASH_ORDER.map((k) => f[k]).join('')

/** The JSON body: only the fields used (ABA: omit, never null); amount and lifetime as numbers */
export function qrBody(f: AbaQrFields, hash: string): Record<string, string | number> {
     const body: Record<string, string | number> = {}
     for (const k of ABA_QR_HASH_ORDER) {
          if (f[k] === '') continue
          body[k] = k === 'amount' || k === 'lifetime' ? Number(f[k]) : f[k]
     }
     body.hash = hash
     return body
}

/** Reads the generate-qr answer: the KHQR text (exactly as returned) and the ABA app link */
export function readQr(body: unknown): AbaPurchaseResult {
     const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
     const status = b.status as Record<string, unknown> | undefined
     const code = status?.code
     const qrString = text(b.qrString) || text(b.qr_string)
     if (!qrString || (code !== undefined && String(code) !== '0')) {
          return { ok: false, message: abaMessage(body) }
     }
     return { ok: true, qrString, deeplink: text(b.abapay_deeplink), checkoutUrl: null }
}

/** What the guest's browser sends ABA through its checkout plugin: the address and the signed fields */
export type AbaWebCheckout = { formUrl: string; fields: Record<string, string> }

export type AbaPurchaseResult =
     | { ok: true; qrString: string; deeplink: string; checkoutUrl: string | null }
     | { ok: false; message: string }

const text = (v: unknown) => (typeof v === 'string' ? v : '')

/** ABA's errors come as { status: { code, message } } (or a bare message) */
export function abaMessage(body: unknown): string {
     if (body && typeof body === 'object') {
          const b = body as Record<string, unknown>
          const status = b.status as Record<string, unknown> | undefined
          const msg = text(status?.message) || text(b.message) || text(b.description)
          const code = status?.code ?? b.code
          if (msg) return code !== undefined && code !== '' ? `${msg} (${String(code)})` : msg
     }
     return typeof body === 'string' && body.trim() ? body.trim().slice(0, 200) : 'No answer'
}

/** ABA's QR payment page (`checkout_qr_url`), only when it is ABA's own https address — else null */
export function abaPageUrl(value: string): string | null {
     try {
          const url = new URL(value)
          const host = url.hostname.toLowerCase()
          const aba = host === 'payway.com.kh' || host.endsWith('.payway.com.kh')
          return url.protocol === 'https:' && aba ? url.toString() : null
     } catch {
          return null
     }
}

/** Reads the purchase answer: the QR text and the ABA app link, or why not */
export function readPurchase(body: unknown): AbaPurchaseResult {
     const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
     const qrString = text(b.qr_string) || text(b.qrString)
     // Exactly as ABA returned it
     const deeplink = text(b.abapay_deeplink)
     if (!qrString && !deeplink) return { ok: false, message: abaMessage(body) }
     return { ok: true, qrString, deeplink, checkoutUrl: abaPageUrl(text(b.checkout_qr_url)) }
}

export type AbaStatus = 'approved' | 'pending' | 'declined' | 'refunded' | 'cancelled' | 'unknown'

export type AbaCheck = {
     status: AbaStatus
     /** What the guest paid, and in which currency */
     amount: number | null
     currency: string | null
     /** Approval code (the bank reference on the receipt) */
     apv: string | null
     message: string
}

const BY_CODE: Record<number, AbaStatus> = {
     0: 'approved',
     2: 'pending',
     3: 'declined',
     4: 'refunded',
     7: 'cancelled',
}

/** Reads check-transaction: data.payment_status_code (0 approved · 2 pending · 3 declined · 4 refunded · 7 cancelled) */
export function readCheck(body: unknown): AbaCheck {
     const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
     const data = (b.data && typeof b.data === 'object' ? b.data : null) as Record<
          string,
          unknown
     > | null
     if (!data)
          return {
               status: 'unknown',
               amount: null,
               currency: null,
               apv: null,
               message: abaMessage(body),
          }
     const code = Number(data.payment_status_code)
     const byName = text(data.payment_status).toLowerCase() as AbaStatus
     const status =
          BY_CODE[code] ??
          (['approved', 'pending', 'declined', 'refunded', 'cancelled'].includes(byName)
               ? byName
               : 'unknown')
     const amount = Number(data.payment_amount ?? data.total_amount)
     return {
          status,
          amount: Number.isFinite(amount) ? amount : null,
          currency: text(data.payment_currency) || null,
          apv: text(data.apv) || null,
          message: abaMessage(body),
     }
}

/** Paid in full? (the guest paid the bill's amount, in dollars) */
export const paidInFull = (check: AbaCheck, amountUsd: number) =>
     check.status === 'approved' &&
     (check.amount === null || Math.abs(check.amount - amountUsd) < 0.005) &&
     (check.currency === null || check.currency.toUpperCase() === 'USD')
