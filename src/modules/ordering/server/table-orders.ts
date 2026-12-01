import 'server-only'

import type { Payload } from 'payload'

import type { Order, TableSession } from '@/payload-types'

/**
 * A table's current visit and its orders, newest first — what the guest's orders page shows.
 * Public read: names the tenant explicitly (Module 14 §5.2 rule 4). No visit yet = no orders.
 */
export async function loadTableOrders(
     payload: Payload,
     organizationId: number,
     tableId: number,
): Promise<{ session: TableSession | null; orders: Order[] }> {
     const tenant = { tenant: { equals: organizationId } }
     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: { ...tenant, table: { equals: tableId }, status: { not_equals: 'closed' } },
          sort: '-startedAt',
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     const session = docs[0] ?? null
     if (!session) return { session: null, orders: [] }
     const orders = await payload.find({
          collection: 'orders',
          where: { ...tenant, session: { equals: session.id } },
          sort: '-placedAt',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return { session, orders: orders.docs }
}
