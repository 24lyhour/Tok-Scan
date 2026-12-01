'use server'

import { revalidatePath } from 'next/cache'

import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { SERVER_WRITE } from '../collections/server-write'
import { canMove, STATUS_TIME_FIELD } from '../logic/lifecycle'
import type { OrderingErrorCode } from '../validation/errors'
import { setStatusSchema } from '../validation/order.schema'

export type SetStatusResult = { ok: true } | { ok: false; error: OrderingErrorCode }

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
