import 'server-only'

import type { Payload } from 'payload'

import { SERVER_WRITE } from '../collections/server-write'
import { isActive, STATUS_TIME_FIELD } from '../logic/lifecycle'
import { keepActivity } from './visits'

export type VoidResult = 'voided' | 'notVoidable' | 'notFound'

/**
 * Void one of this branch's orders (decision #17: after cooking starts only a manager may, with a
 * reason): it becomes Cancelled — off the bill, the kitchen board and the reports — and its
 * activity says who voided it, why and who approved it. Any order still active (not Completed:
 * a paid order is refunded instead, not voided). The CALLER checks who may void (Billing:
 * manager approval) — this writes as tok-scan's server.
 */
export async function voidOrder(
     payload: Payload,
     ref: { organizationId: number; outletId: number; orderId: number },
     who: { by: string; staff: number | null; note: string },
): Promise<VoidResult> {
     const { docs } = await payload.find({
          collection: 'orders',
          where: {
               id: { equals: ref.orderId },
               tenant: { equals: ref.organizationId },
               outlet: { equals: ref.outletId },
          },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const order = docs[0]
     if (!order) return 'notFound'
     if (!isActive(order.status)) return 'notVoidable'
     const at = new Date().toISOString()
     await payload.update({
          collection: 'orders',
          id: order.id,
          data: {
               status: 'cancelled',
               [STATUS_TIME_FIELD.cancelled]: at,
               activity: [
                    ...keepActivity(order.activity),
                    {
                         at,
                         status: 'cancelled' as const,
                         by: who.by,
                         staff: who.staff,
                         note: who.note,
                    },
               ],
          },
          depth: 0,
          overrideAccess: true,
          context: SERVER_WRITE,
     })
     return 'voided'
}
