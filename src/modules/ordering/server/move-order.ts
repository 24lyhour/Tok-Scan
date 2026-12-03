import 'server-only'

import type { OrgContext } from '@/modules/tenancy'

import type { OrderStatus } from '../collections/orders/constants'
import { SERVER_WRITE } from '../collections/server-write'
import { STATUS_TIME_FIELD } from '../logic/lifecycle'
import type { OrderingErrorCode } from '../validation/errors'
import { keepActivity } from './visits'

export type MoveOrderResult = { ok: true } | { ok: false; error: OrderingErrorCode }

/**
 * Staff move one of this branch's orders: `stepsOf` gets its current status and returns the
 * statuses to go through (null = not allowed now, e.g. another device moved it first). Each step
 * writes its time and an activity line with who (name + staff id — their shift report counts it).
 * Runs as the signed-in person (their access rules apply). The caller checks `can.workOrders`.
 */
export async function moveOrder(
     { payload, user, outlet, member }: Pick<OrgContext, 'payload' | 'user' | 'outlet' | 'member'>,
     id: number,
     stepsOf: (from: OrderStatus) => OrderStatus[] | null,
): Promise<MoveOrderResult> {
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
          const steps = stepsOf(order.status)
          if (!steps?.length) return { ok: false, error: 'statusInvalid' }

          const at = new Date().toISOString()
          const by = member?.name ?? (user.name?.trim() || user.email)
          const staff = member?.id ?? null
          // `serverWrite` lets this server code write the activity log and step times, which
          // nobody can edit from outside
          await payload.update({
               collection: 'orders',
               id: order.id,
               data: {
                    status: steps[steps.length - 1],
                    ...Object.fromEntries(steps.map((s) => [STATUS_TIME_FIELD[s], at])),
                    activity: [
                         ...keepActivity(order.activity),
                         ...steps.map((status) => ({ at, status, by, staff })),
                    ],
               },
               user,
               overrideAccess: false,
               context: SERVER_WRITE,
          })
          return { ok: true }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Ordering: changing an order status failed' })
          return { ok: false, error: 'generic' }
     }
}
