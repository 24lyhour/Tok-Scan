import 'server-only'

import type { Payload } from 'payload'

import type { Payment, User } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

/** How an order was paid: its invoice and the payment's method */
export type OrderPayment = {
     invoice: string
     method: Payment['method'] | null
}

/**
 * The paid orders among `orderIds`: each one's invoice and payment method (Transactions → Payment,
 * decided 2026-12-04). Read as the signed-in person (access rules apply), this restaurant only.
 */
export async function paymentsOfOrders(
     payload: Payload,
     user: User,
     organizationId: number,
     orderIds: readonly number[],
): Promise<Record<number, OrderPayment>> {
     if (!orderIds.length) return {}
     const readAs = { user, overrideAccess: false } as const
     const { docs: invoices } = await payload.find({
          collection: 'invoices',
          where: {
               tenant: { equals: organizationId },
               orders: { in: [...orderIds] },
               status: { in: ['paid', 'refunded'] },
          },
          select: { number: true, orders: true },
          pagination: false,
          depth: 0,
          ...readAs,
     })
     if (!invoices.length) return {}
     const { docs: payments } = await payload.find({
          collection: 'payments',
          where: {
               tenant: { equals: organizationId },
               invoice: { in: invoices.map((i) => i.id) },
          },
          select: { invoice: true, method: true },
          pagination: false,
          depth: 0,
          ...readAs,
     })
     const methodOf = new Map(payments.map((p) => [relationId(p.invoice), p.method] as const))
     const wanted = new Set(orderIds)
     const result: Record<number, OrderPayment> = {}
     for (const invoice of invoices) {
          for (const order of invoice.orders ?? []) {
               const id = relationId(order)
               if (id && wanted.has(id)) {
                    result[id] = {
                         invoice: invoice.number,
                         method: methodOf.get(invoice.id) ?? null,
                    }
               }
          }
     }
     return result
}
