import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * A plan receipt's share key (decided 2026-12-14): Share on the receipt gives a link that opens
 * that ONE paid receipt without logging in (for an accountant, a partner). The key is an HMAC of the
 * invoice signed with the server's secret — kept nowhere, unguessable, and it opens nothing else.
 * Changing PAYLOAD_SECRET ends every shared link.
 */
const LENGTH = 32

const sign = (secret: string, invoice: { id: number; number: string }) =>
     createHmac('sha256', secret)
          .update(`tok-scan:plan-receipt:v1:${invoice.id}:${invoice.number}`)
          .digest('base64url')
          .slice(0, LENGTH)

export const receiptKey = sign

/** Is `key` this invoice's share key? (constant time) */
export function isReceiptKey(
     secret: string,
     invoice: { id: number; number: string },
     key: string,
): boolean {
     const want = Buffer.from(sign(secret, invoice))
     const given = Buffer.from(key)
     return given.length === want.length && timingSafeEqual(given, want)
}
