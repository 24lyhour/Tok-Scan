'use server'

import { revalidatePath } from 'next/cache'

import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { tapSteps } from '../logic/lifecycle'
import { moveOrder, type MoveOrderResult } from '../server/move-order'
import { closeVisit } from '../server/visits'
import { closeTableSchema, setStatusSchema } from '../validation/order.schema'

export type SetStatusResult = MoveOrderResult
export type CloseTableResult = SetStatusResult

/**
 * Staff move an order one tap forward — Accept (= start cooking: Confirmed + Preparing at once,
 * decided 2026-11-30) → Ready → Served → Completed — or cancel it (only before cooking starts —
 * guide p.19). Owner, or a staff member who may work orders (guide
 * p.17: manager, cashier, kitchen, waiter); only this branch's orders; every change is written to
 * the order's activity log with who (name + staff id — their shift report counts it) and when.
 */
export async function setOrderStatus(input: unknown): Promise<SetStatusResult> {
     const ctx = await getOrgContext()
     const parsed = setStatusSchema.safeParse(input)
     if (!ctx.can.workOrders || !parsed.success) return { ok: false, error: 'generic' }
     const { id, status } = parsed.data

     const result = await moveOrder(ctx, id, (from) => tapSteps(from, status))
     if (result.ok) revalidatePath(APP_ROUTES.orders)
     return result
}

/**
 * Staff "Close table" — the guests have left: the visit ends, its served orders become Completed
 * (with who and when in their activity), and the table is free for the next guests (who then
 * see none of these orders). Refused while an order is still waiting, cooking or ready to serve.
 * Owner, or a staff member who may work orders; only this branch's visits.
 */
export async function closeTable(input: unknown): Promise<CloseTableResult> {
     const { payload, user, outlet, can, member } = await getOrgContext()
     const parsed = closeTableSchema.safeParse(input)
     if (!can.workOrders || !parsed.success) return { ok: false, error: 'generic' }

     try {
          const { docs } = await payload.find({
               collection: 'table-sessions',
               where: { id: { equals: parsed.data.sessionId }, outlet: { equals: outlet.id } },
               limit: 1,
               depth: 0,
               user,
               overrideAccess: false,
          })
          const session = docs[0]
          if (!session) return { ok: false, error: 'generic' }
          // Already closed (another device, or it ended by itself): the table is free — done
          if (session.status !== 'closed') {
               const result = await closeVisit(payload, session, {
                    by: member?.name ?? (user.name?.trim() || user.email),
                    staff: member?.id ?? null,
                    user,
                    overrideAccess: false,
               })
               if (result === 'busy') return { ok: false, error: 'tableBusy' }
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Ordering: closing a table failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.orders)
     return { ok: true }
}
