/**
 * Invoice and transaction numbers (guide p.19, decision #1/#2), pure. Invoices: restaurant code +
 * month + running number per organization — INV-MHB-2611-00482. Transactions: random — TXN-8F3K29QX.
 */
import { RESTAURANT_TIME_ZONE } from '@/shared/lib/time'

/** YYMM in Phnom Penh */
export function invoiceMonth(now = new Date()): string {
     const parts = new Intl.DateTimeFormat('en-GB', {
          year: '2-digit',
          month: '2-digit',
          timeZone: RESTAURANT_TIME_ZONE,
     }).formatToParts(now)
     const part = (type: Intl.DateTimeFormatPartTypes) =>
          parts.find((p) => p.type === type)?.value ?? '00'
     return `${part('year')}${part('month')}`
}

/** Every invoice number of that restaurant and month starts with this */
export const invoicePrefix = (code: string, month: string) => `INV-${code.toUpperCase()}-${month}-`

/** INV-MHB-2611-00482 */
export const invoiceNumber = (prefix: string, sequence: number) =>
     `${prefix}${String(sequence).padStart(5, '0')}`

/** The number after the month's numbers so far (gaps after a failed save are fine) */
export function nextInvoiceSequence(numbers: readonly string[], prefix: string): number {
     const used = numbers
          .filter((n) => n.startsWith(prefix))
          .map((n) => Number(n.slice(prefix.length)))
          .filter(Number.isInteger)
     return (used.length ? Math.max(...used) : 0) + 1
}

/** No 0/O or 1/I: easy to read out over the phone */
const TXN_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

const code8 = (random: Uint8Array) =>
     [...random.slice(0, 8)].map((b) => TXN_ALPHABET[b % TXN_ALPHABET.length]).join('')

/** A ledger number from 8 random bytes: TXN-8F3K29QX (payment), RFD-8F3K29QX (refund) */
export const numberOf = (prefix: 'TXN' | 'RFD', random: Uint8Array) => `${prefix}-${code8(random)}`

/** TXN-8F3K29QX from 8 random bytes */
export const transactionNumber = (random: Uint8Array) => numberOf('TXN', random)
