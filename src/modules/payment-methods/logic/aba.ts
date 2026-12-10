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

/** The text a purchase signs */
export const purchaseHashText = (f: AbaPurchaseFields) =>
     ABA_PURCHASE_HASH_ORDER.map((k) => f[k]).join('')

/** The text a check-transaction (and a close-transaction) signs */
export const checkHashText = (reqTime: string, merchantId: string, tranId: string) =>
     reqTime + merchantId + tranId

const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64')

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
 * A guest's payment: ABA PAY deep link + KHQR (any Bakong bank app), in USD, living `minutes`.
 * ABA confirms to `callbackUrl` (base64, as its docs ask).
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
}): AbaPurchaseFields {
     return {
          req_time: input.reqTime,
          merchant_id: input.merchantId,
          tran_id: input.tranId,
          amount: abaAmount(input.amountUsd),
          // Description only (ABA doesn't price from it), at most 50 lines
          items: input.items.length
               ? b64(
                      asciiJson(
                           input.items.slice(0, 50).map((item) => ({
                                ...item,
                                price: Math.round(item.price * 100) / 100,
                           })),
                      ),
                 )
               : '',
          shipping: '',
          firstname: '',
          lastname: '',
          email: '',
          phone: '',
          type: 'purchase',
          payment_option: 'abapay_khqr_deeplink',
          return_url: b64(input.callbackUrl),
          cancel_url: '',
          // ABA's own payment page (checkout_qr_url) sends the guest back to their bill when paid
          continue_success_url: input.returnUrl ?? '',
          return_deeplink: input.returnUrl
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

/** KHQR's checksum (EMV QR: CRC-16/CCITT-FALSE over everything up to and including "6304") */
export function khqrChecksum(payload: string): string {
     let crc = 0xffff
     for (const char of payload) {
          crc ^= char.charCodeAt(0) << 8
          for (let bit = 0; bit < 8; bit++) {
               crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
          }
     }
     return crc.toString(16).toUpperCase().padStart(4, '0')
}

/** A whole KHQR whose checksum matches */
export const isValidKhqr = (value: string) =>
     /6304[0-9A-F]{4}$/i.test(value) &&
     khqrChecksum(value.slice(0, -4)) === value.slice(-4).toUpperCase()

const decode = (value: string) => {
     try {
          return decodeURIComponent(value)
     } catch {
          return null
     }
}

/**
 * ABA's `abapay_deeplink` written another way — the fallback after the guest opened ABA's own link
 * (exactly as returned, as ABA asks) and came back: its KHQR written so every reader gets the same code. ABA writes the KHQR's spaces as "+"
 * ("ABA+Bank", seen 2026-12-10): read as a URL the "+" stays, the checksum fails and ABA Mobile
 * says "Invalid QR" — while the same QR scanned (POS, customer display) pays. With %20 instead,
 * both ways of reading give the real code, unchanged. Only when the code read with spaces passes
 * its checksum; otherwise ABA's link as it is.
 */
export function abaAppLink(link: string): string {
     const match = /([?&]qrcode=)([^&#]*)/.exec(link)
     if (!match) return link
     const raw = match[2]
     const khqr = [decode(raw.replace(/\+/g, ' ')), decode(raw)].find(
          (value): value is string => value !== null && isValidKhqr(value),
     )
     if (!khqr) return link
     const start = match.index + match[1].length
     return link.slice(0, start) + encodeURIComponent(khqr) + link.slice(start + raw.length)
}

/** Reads the purchase answer: the QR text and the ABA app link, or why not */
export function readPurchase(body: unknown): AbaPurchaseResult {
     const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
     const qrString = text(b.qr_string) || text(b.qrString)
     // Saved and opened exactly as ABA returned it (abaAppLink: the fallback)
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
