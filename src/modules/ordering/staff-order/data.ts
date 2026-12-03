import 'server-only'

import type { GuestMenuCategory } from '@/modules/catalog'
import type { OrgContext } from '@/modules/tenancy'
import type { Table } from '@/payload-types'

import { loadStaffMenu } from '../server/table-menu'

type Ctx = Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>

/** A table of the signed-in person's branch that takes orders (active), read as them */
export async function findStaffTable(
     { payload, user, organization, outlet }: Ctx,
     tableId: number,
): Promise<Table | null> {
     const { docs } = await payload.find({
          collection: 'tables',
          where: {
               id: { equals: tableId },
               tenant: { equals: organization.id },
               outlet: { equals: outlet.id },
               active: { not_equals: false },
          },
          limit: 1,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return docs[0] ?? null
}

/** What the POS order pad shows: the table (null = no table), and every dish staff can sell */
export type OrderPadData = { tableId: number | null; categories: GuestMenuCategory[] }

/**
 * The order pad (staff, POS) of a table, or with no table (`null`): every dish on any of the
 * restaurant's menus (loadStaffMenu — the same list "Send to kitchen" checks, whichever table is
 * chosen). Null when the table isn't one of this branch's.
 */
export async function loadOrderPad(ctx: Ctx, tableId: number | null): Promise<OrderPadData | null> {
     const table = tableId === null ? null : await findStaffTable(ctx, tableId)
     if (tableId !== null && !table) return null
     const { categories } = await loadStaffMenu(ctx.payload, ctx.organization.id)
     return {
          tableId: table?.id ?? null,
          categories: categories.filter((c) => c.dishes.length > 0),
     }
}
