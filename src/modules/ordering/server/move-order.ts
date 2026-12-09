import 'server-only'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import type { OrderStatus } from '../collections/orders/constants'
import { SERVER_WRITE } from '../collections/server-write'
import { STATUS_TIME_FIELD } from '../logic/lifecycle'
import type { OrderingErrorCode } from '../validation/errors'
import { closeVisit, keepActivity } from './visits'

export type MoveOrderResult = { ok: true } | { ok: false; error: OrderingErrorCode }

/**
 * Staff move one of this branch's orders: `stepsOf` gets its current status and returns the
 * statuses to go through (null = not allowed now, e.g. another device moved it first). Each step
 * writes its time and an activity line with who (name + staff id — their shift report counts it).
 * An order already paid (an order with no table pays first) goes on to Completed when it is
 * served, and its visit with no table closes. Runs as the signed-in person (their access rules
 * apply). The caller checks `can.workOrders`.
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
               pagination: false,
               depth: 0,
               user,
               overrideAccess: false,
          })
          const order = docs[0]
          if (!order) return { ok: false, error: 'generic' }
          const asked = stepsOf(order.status)
          if (!asked?.length) return { ok: false, error: 'statusInvalid' }
          // Paid already: served = handed over, nothing left to pay (decision #19)
          const prepaidServed = Boolean(order.paidAt) && asked[asked.length - 1] === 'served'
          const steps: OrderStatus[] = prepaidServed ? [...asked, 'completed'] : asked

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
          // Its visit with no table is over once nothing is left (best effort: Close on the POS
          // does it by hand otherwise)
          const sessionId = relationId(order.session)
          if (prepaidServed && relationId(order.table) == null && sessionId) {
               try {
                    const session = await payload.findByID({
                         collection: 'table-sessions',
                         id: sessionId,
                         depth: 0,
                         user,
                         overrideAccess: false,
                    })
                    if (session.status !== 'closed') {
                         await closeVisit(payload, session, {
                              by,
                              staff,
                              user,
                              overrideAccess: false,
                         })
                    }
               } catch (error) {
                    payload.logger.error({
                         err: error,
                         msg: 'Ordering: closing a paid visit failed',
                    })
               }
          }
          return { ok: true }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Ordering: changing an order status failed' })
          return { ok: false, error: 'generic' }
     }
}
