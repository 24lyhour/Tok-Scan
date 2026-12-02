'use server'

import { revalidatePath } from 'next/cache'

import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { SERVER_WRITE } from '../collections/server-write'
import { canMove, STATUS_TIME_FIELD } from '../logic/lifecycle'
import { closeVisit } from '../server/visits'
import type { OrderingErrorCode } from '../validation/errors'
import { closeTableSchema, setStatusSchema } from '../validation/order.schema'

export type SetStatusResult = { ok: true } | { ok: false; error: OrderingErrorCode }
export type CloseTableResult = SetStatusResult

/**
 * Staff move an order one step (Accept → Preparing → Ready → Served → Completed) or cancel it
 * (only before cooking starts — guide p.19). Owner / admin for now (staff roles: Module 12); only
 * this branch's orders; every change is written to the order's activity log with who and when.
 */
export async function setOrderStatus(input: unknown): Promise<SetStatusResult> {
     const { payload, user, outlet, canEdit } = await getOrgContext()
     const parsed = setStatusSchema.safeParse(input)
     if (!canEdit || !parsed.success) return { ok: false, error: 'generic' }
     const { id, status } = parsed.data

     try {
          const { docs } = await payload.find({
               collection: 'orders',
               where: { id: { equals: id }, outlet: { equals: outlet.id } },
               limit: 1,
               depth: 0,
               user,
               overrideAccess: false,
          })
          const order = docs[0]
          if (!order) return { ok: false, error: 'generic' }
          if (!canMove(order.status, status)) return { ok: false, error: 'statusInvalid' }

          const at = new Date().toISOString()
          // As the staff member (their access rules apply); `serverWrite` lets this server code
          // write the activity log and step times, which nobody can edit from outside
          await payload.update({
               collection: 'orders',
               id: order.id,
               data: {
                    status,
                    [STATUS_TIME_FIELD[status]]: at,
                    activity: [
                         ...(order.activity ?? []).map(({ at: a, status: s, by }) => ({
                              at: a,
                              status: s,
                              by,
                         })),
                         { at, status, by: user.name?.trim() || user.email },
                    ],
               },
               user,
               overrideAccess: false,
               context: SERVER_WRITE,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Ordering: changing an order status failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.orders)
     return { ok: true }
}

/**
 * Staff "Close table" — the guests have left: the visit ends, its served orders become Completed
 * (with who and when in their activity), and the table is free for the next guests (who then
 * see none of these orders). Refused while an order is still waiting, cooking or ready to serve.
 * Owner / admin for now (staff roles: Module 12); only this branch's visits.
 */
export async function closeTable(input: unknown): Promise<CloseTableResult> {
     const { payload, user, outlet, canEdit } = await getOrgContext()
     const parsed = closeTableSchema.safeParse(input)
     if (!canEdit || !parsed.success) return { ok: false, error: 'generic' }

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
                    by: user.name?.trim() || user.email,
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
