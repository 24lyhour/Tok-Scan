import 'server-only'

import type { GuestMenuCategory } from '@/modules/catalog'
import type { OrgContext } from '@/modules/tenancy'
import type { Table } from '@/payload-types'

import { usesKitchen } from '../logic/kitchen'
import type { OrderType } from '../collections/orders/constants'
import { type TaxSettings, taxesFor, taxSettingsOf } from '../logic/totals'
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
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return docs[0] ?? null
}

/**
 * What the POS order pad shows: the table (null = no table), every dish staff can sell, and
 * whether orders go to the kitchen (else they are served at once: "Add to bill" / "Charge")
 */
export type OrderPadData = {
     tableId: number | null
     categories: GuestMenuCategory[]
     kitchen: boolean
     /** The branch's service charge (a table only) and VAT: the ticket's live totals */
     taxes: TaxSettings
}

/**
 * The order pad (staff, POS) of a table, or with no table (`null`): every dish on any of the
 * restaurant's menus (loadStaffMenu — the same list "Send to kitchen" checks, whichever table is
 * chosen). Null when the table isn't one of this branch's.
 */
export async function loadOrderPad(
     ctx: Ctx,
     tableId: number | null,
     /** With no table: the New sale tab (Takeaway has no service charge, Dining has) */
     type: OrderType = 'takeaway',
): Promise<OrderPadData | null> {
     const table = tableId === null ? null : await findStaffTable(ctx, tableId)
     if (tableId !== null && !table) return null
     const { categories } = await loadStaffMenu(ctx.payload, ctx.organization.id, ctx.outlet.id)
     const taxes = taxSettingsOf(ctx.outlet.taxes)
     return {
          tableId: table?.id ?? null,
          categories: categories.filter((c) => c.dishes.length > 0),
          kitchen: usesKitchen(ctx.outlet),
          taxes: taxesFor(taxes, table ? 'dine_in' : type),
     }
}
