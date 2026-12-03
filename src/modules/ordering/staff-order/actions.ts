'use server'

import { revalidatePath } from 'next/cache'

import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { priceLines } from '../logic/price-lines'
import { createOrder } from '../server/create-order'
import { loadTableMenu } from '../server/table-menu'
import type { OrderingErrorCode } from '../validation/errors'
import { staffOrderSchema } from '../validation/order.schema'
import { findStaffTable } from './data'

export type StaffOrderResult =
     { ok: true; number: string; sessionId: number } | { ok: false; error: OrderingErrorCode }

/**
 * Staff "Send to kitchen" from the POS (guide p.14 "Edit order"): walk-ins, guests without a
 * phone, one more round of drinks — or a takeaway (no table: its own bill, no service charge). Owner, or a staff member who may work orders; only a table of
 * their own branch. Priced from the database exactly like the guest's "Send order" (the same
 * menu rules, sold-out dishes refused) and saved as Pending, so the kitchen gets it the same way.
 * The activity log keeps who took it.
 */
export async function placeStaffOrder(input: unknown): Promise<StaffOrderResult> {
     const ctx = await getOrgContext()
     const { payload, user, organization, outlet, can, member, staffMode } = ctx
     if (!can.workOrders || (staffMode && !member)) return { ok: false, error: 'generic' }
     const parsed = staffOrderSchema.safeParse(input)
     if (!parsed.success) {
          return {
               ok: false,
               error: parsed.error.issues.some((i) => i.path[0] === 'lines')
                    ? 'emptyCart'
                    : 'generic',
          }
     }
     const { tableId, lines, note } = parsed.data

     const table = tableId === null ? null : await findStaffTable(ctx, tableId)
     if (tableId !== null && !table) return { ok: false, error: 'invalidTable' }
     // A takeaway orders from the menus on now (no table's own menu)
     const { dishes } = await loadTableMenu(payload, organization.id, table ?? { menu: null })
     const priced = priceLines(lines, dishes)
     if (!priced.ok) return priced

     try {
          const { number, sessionId } = await createOrder(
               payload,
               { organization, outlet, table },
               {
                    lines: priced.lines,
                    note,
                    source: 'waiter',
                    by: member?.name ?? (user.name?.trim() || user.email),
                    staff: member?.id ?? null,
               },
          )
          revalidatePath(APP_ROUTES.orders)
          revalidatePath(APP_ROUTES.kitchen)
          revalidatePath(APP_ROUTES.pos)
          return { ok: true, number, sessionId }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Ordering: a staff order failed' })
          return { ok: false, error: 'generic' }
     }
}
