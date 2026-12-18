'use server'

import { revalidatePath } from 'next/cache'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { autoPrintsKitchen, type KitchenPrintItem, kitchenSteps } from '../logic/kitchen'
import { moveOrder, type MoveOrderResult } from '../server/move-order'
import { kitchenStepSchema } from '../validation/order.schema'
import { loadKitchenToPrint } from './data'

/**
 * A kitchen display button (Module 6, guide p.13): Accept (= start cooking: Confirmed and
 * Preparing at once), Mark ready, Served, or Reject (only before cooking starts). Owner, or a
 * staff member who may work orders (guide p.17); only this branch's orders. Refused when another
 * device already moved the order (the board then shows where it is now).
 */
export async function kitchenStep(input: unknown): Promise<MoveOrderResult> {
     const ctx = await getWritableOrgContext()
     const parsed = kitchenStepSchema.safeParse(input)
     if (!ctx.can.workOrders || !parsed.success) return { ok: false, error: 'generic' }
     const { id, to } = parsed.data

     const result = await moveOrder(ctx, id, (from) => kitchenSteps(from, to))
     if (result.ok) {
          revalidatePath(APP_ROUTES.kitchen)
          revalidatePath(APP_ROUTES.orders)
     }
     return result
}

/**
 * Settings → Printer → kitchen tickets (decided 2026-12-18): the branch's orders whose ticket
 * prints by itself, read by `KitchenAutoPrint` on its own while the page doesn't refresh (a dialog
 * open on the POS stops the page's refresh, not the kitchen's paper). Read only; null when the
 * switch is off or this person may not see the orders.
 */
export async function kitchenToPrint(): Promise<KitchenPrintItem[] | null> {
     const ctx = await getWritableOrgContext()
     if (!ctx.can.workOrders && !ctx.can.useKitchen) return null
     if (!autoPrintsKitchen(ctx.outlet)) return null
     return loadKitchenToPrint(ctx)
}
