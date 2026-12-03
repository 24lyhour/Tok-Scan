/** Refunds, pure (Module 3 spec §5). USD to the cent. */
import type { InvoiceStatus } from '../collections/invoices/constants'

const cents = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

/** What can still be refunded on a payment */
export const refundableLeft = (amount: number, refundedSoFar: number) =>
     Math.max(0, cents(amount - refundedSoFar))

/** Is this refund allowed? More than 0, at most what is left */
export const canRefund = (amount: number, left: number) =>
     amount > 0 && cents(amount) <= cents(left)

/** The invoice after refunds: all of it given back → Refunded (decision #25) */
export const statusAfterRefund = (paid: number, refunded: number): InvoiceStatus =>
     cents(refunded) >= cents(paid) ? 'refunded' : 'paid'
