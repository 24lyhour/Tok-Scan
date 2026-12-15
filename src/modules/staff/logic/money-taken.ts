/**
 * The money a person took (decided 2026-12-04), pure: the payments they confirmed at the counter
 * (each part of a split payment on its own) less the refunds they gave back. My shift shows it for
 * the shift ("Payments I took", saved in the end-of-shift report); Sales Reports → By staff shows
 * it per person ("Collected"). Payments and refunds name who did them (`staff`, `by`).
 */
import { PAYMENT_METHODS, type PaymentMethod } from '@/modules/billing/rules'

export type TakenPayment = { invoice: number; method: PaymentMethod; amount: number }
export type TakenRefund = { method: PaymentMethod; amount: number }

/** One line of what a person took (My shift, the end-of-shift report): a payment, or a refund (−) */
export type TakenRow = {
     key: string
     kind: 'payment' | 'refund'
     at: number
     /** TXN-… / RFD-… */
     number: string
     invoice: string
     /** The table's label; '' = no table (then `eatIn`: Dine-in, else Takeaway) */
     table: string
     eatIn: boolean
     method: PaymentMethod
     /** Refunds negative */
     amount: number
}

export type MoneyTaken = {
     /** Bills paid (a split payment is one bill) */
     bills: number
     /** Payments confirmed (each part of a split payment is one) */
     payments: number
     collected: number
     /** Per method, in the usual order (cash first), only the ones used; `count` = payments
      *  (absent in reports saved before 2026-12-15) */
     byMethod: { method: PaymentMethod; total: number; count?: number }[]
     /** Refunds given back: how many, and how much */
     refunds: number
     refunded: number
     /** Collected less refunded */
     net: number
}

const cents = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100

export function moneyTaken(
     payments: readonly TakenPayment[],
     refunds: readonly TakenRefund[] = [],
): MoneyTaken {
     const collected = cents(payments.reduce((sum, p) => sum + p.amount, 0))
     const refunded = cents(refunds.reduce((sum, r) => sum + r.amount, 0))
     return {
          bills: new Set(payments.map((p) => p.invoice)).size,
          payments: payments.length,
          collected,
          byMethod: PAYMENT_METHODS.flatMap((method) => {
               const used = payments.filter((p) => p.method === method)
               return used.length
                    ? [
                           {
                                method,
                                total: cents(used.reduce((sum, p) => sum + p.amount, 0)),
                                count: used.length,
                           },
                      ]
                    : []
          }),
          refunds: refunds.length,
          refunded,
          net: cents(collected - refunded),
     }
}

/** A saved one read back from the database (json) — null when it is not one */
export function asMoneyTaken(value: unknown): MoneyTaken | null {
     if (!value || typeof value !== 'object') return null
     const r = value as Record<string, unknown>
     const numbers: (keyof MoneyTaken)[] = [
          'bills',
          'payments',
          'collected',
          'refunds',
          'refunded',
          'net',
     ]
     if (!numbers.every((k) => typeof r[k] === 'number') || !Array.isArray(r.byMethod)) return null
     const byMethod = (r.byMethod as unknown[]).filter(
          (x): x is MoneyTaken['byMethod'][number] =>
               !!x &&
               typeof x === 'object' &&
               PAYMENT_METHODS.includes((x as { method: PaymentMethod }).method) &&
               typeof (x as { total: unknown }).total === 'number',
     )
     return { ...(r as MoneyTaken), byMethod }
}
