import 'server-only'

import type { GuestMenuCategory } from '@/modules/catalog'
import type { OrgContext } from '@/modules/tenancy'
import type { Table } from '@/payload-types'

import { loadTableMenu } from '../server/table-menu'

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

/**
 * What the POS order pad shows: the table (null = takeaway), and the menu its guests could order
 * from right now
 */
export type OrderPadData = { tableId: number | null; categories: GuestMenuCategory[] }

/**
 * The order pad of a table (staff, POS): the same menu as the table's QR page right now — the
 * same rules "Send to kitchen" checks; a takeaway (`null`): the menus on now. Null when the table
 * isn't one of this branch's.
 */
export async function loadOrderPad(ctx: Ctx, tableId: number | null): Promise<OrderPadData | null> {
     const table = tableId === null ? null : await findStaffTable(ctx, tableId)
     if (tableId !== null && !table) return null
     const { categories } = await loadTableMenu(
          ctx.payload,
          ctx.organization.id,
          table ?? { menu: null },
     )
     return {
          tableId: table?.id ?? null,
          categories: categories.filter((c) => c.dishes.length > 0),
     }
}
