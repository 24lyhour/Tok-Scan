import 'server-only'

import type { Payload } from 'payload'

import type { Order, TableSession } from '@/payload-types'

import { findCurrentVisit, type TableRef } from './visits'

/**
 * A table's current visit and its orders, newest first — what the guest's orders page shows.
 * Public read: names the tenant explicitly (Module 14 §5.2 rule 4). No current visit (none yet,
 * closed, or over by time) = no orders: the next guests never see the previous guests' orders.
 */
export async function loadTableOrders(
     payload: Payload,
     ref: TableRef,
): Promise<{ session: TableSession | null; orders: Order[] }> {
     const { current: session } = await findCurrentVisit(payload, ref)
     if (!session) return { session: null, orders: [] }
     const orders = await payload.find({
          collection: 'orders',
          where: {
               tenant: { equals: ref.organizationId },
               outlet: { equals: ref.outletId },
               session: { equals: session.id },
          },
          sort: '-placedAt',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return { session, orders: orders.docs }
}
