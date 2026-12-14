'use server'

import { revalidatePath } from 'next/cache'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { priceLines } from '../logic/price-lines'
import { usesKitchen } from '../logic/kitchen'
import { createOrder } from '../server/create-order'
import { loadStaffMenu } from '../server/table-menu'
import type { OrderingErrorCode } from '../validation/errors'
import { staffOrderSchema } from '../validation/order.schema'
import { findStaffTable } from './data'

export type StaffOrderResult =
     { ok: true; number: string; sessionId: number } | { ok: false; error: OrderingErrorCode }

/**
 * Staff "Send to kitchen" from the POS (guide p.14 "Edit order"): walk-ins, guests without a
 * phone, one more round of drinks — or an order with no table (its own bill, paid first; Takeaway or Dining). Owner, or a staff member who may work orders; only a table of
 * their own branch. Priced from the database like the guest's "Send order" (any menu's dish, at
 * any time — staff sell what the customer asks for; sold-out dishes refused) and saved as Pending, so the kitchen gets it the same way.
 * The activity log keeps who took it.
 */
export async function placeStaffOrder(input: unknown): Promise<StaffOrderResult> {
     const ctx = await getWritableOrgContext()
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
     const { tableId, type, guestTag, lines, note } = parsed.data

     const table = tableId === null ? null : await findStaffTable(ctx, tableId)
     if (tableId !== null && !table) return { ok: false, error: 'invalidTable' }
     // Every dish on any menu, whatever the time or the table's own menu (the pad shows the same)
     const { dishes } = await loadStaffMenu(payload, organization.id, outlet.id)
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
                    // At a table it is always Dining; with none, the New sale tab says
                    type: table ? 'dine_in' : type,
                    // A table is its own name; with none, who it is for
                    guestTag: table ? '' : guestTag,
                    // Counter service: no kitchen step, charged straight away
                    servedAtOnce: !usesKitchen(outlet),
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
