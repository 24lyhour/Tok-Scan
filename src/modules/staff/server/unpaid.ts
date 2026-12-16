import 'server-only'

import type { Payload } from 'payload'

import { relationId } from '@/shared/lib/payload'

/** An order still to pay: not paid (completed) and not cancelled */
const UNPAID = ['pending', 'confirmed', 'preparing', 'ready', 'served'] as const

/**
 * Bills still to pay at a branch: its open visits (tables and takeaways) with an order still to
 * pay. My shift warns about them at Clock out (decided 2026-12-16) — a warning, never a block.
 */
export async function unpaidBillsAt(
     payload: Payload,
     scope: { organizationId: number; outletId: number },
): Promise<number> {
     const { docs } = await payload.find({
          collection: 'orders',
          where: {
               tenant: { equals: scope.organizationId },
               outlet: { equals: scope.outletId },
               status: { in: [...UNPAID] },
               'session.status': { not_equals: 'closed' },
          },
          select: { session: true },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return new Set(docs.map((o) => relationId(o.session))).size
}
