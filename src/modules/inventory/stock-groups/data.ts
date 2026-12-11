import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import type { StockGroupOption, StockGroupRow } from '../types/stock-group'

/**
 * The organization's stock groups in their order (then by name) — read as the signed-in user and
 * filtered by tenant explicitly (Module 14 §5.2).
 */
export async function loadStockGroupOptions(
     payload: Payload,
     user: OrgContext['user'],
     organizationId: number,
): Promise<StockGroupOption[]> {
     const { docs } = await payload.find({
          collection: 'stock-groups',
          where: { tenant: { equals: organizationId } },
          sort: ['sortOrder', 'title'],
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return docs.map(({ id, name, sortOrder }) => ({ id, name, sortOrder: sortOrder ?? 0 }))
}

/** The /inventory/groups list: each group with how many items in use are in it */
export async function loadStockGroups(
     payload: Payload,
     user: OrgContext['user'],
     organizationId: number,
): Promise<StockGroupRow[]> {
     const [groups, items] = await Promise.all([
          loadStockGroupOptions(payload, user, organizationId),
          payload.find({
               collection: 'stock-items',
               where: { tenant: { equals: organizationId }, status: { not_equals: 'archived' } },
               select: { group: true },
               pagination: false,
               depth: 0,
               user,
               overrideAccess: false,
          }),
     ])
     const count = new Map<number, number>()
     for (const item of items.docs) {
          const group = relationId(item.group)
          if (group != null) count.set(group, (count.get(group) ?? 0) + 1)
     }
     return groups.map((g) => ({ ...g, items: count.get(g.id) ?? 0 }))
}
