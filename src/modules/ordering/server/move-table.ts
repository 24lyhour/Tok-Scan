import 'server-only'

import type { Payload } from 'payload'

import type { TableSession } from '@/payload-types'

import { SERVER_WRITE } from '../collections/server-write'
import { keepActivity } from './visits'

/**
 * Move a table's visit (POS "Move table", decided 2026-12-04):
 * - to a free table — the same visit and bill, now at `to`;
 * - onto a table with guests (`into`, its current visit) — every order joins that bill and this
 *   visit closes, empty.
 * Each order gets the new table and an activity line ("Moved T03 → T07"), so the kitchen ticket,
 * the bill and Sales Reports follow. A bill asked for stays asked for. The CALLER checks who may,
 * that nothing on the visit is paid, and the discounts — this writes as tok-scan's server.
 */
export async function moveVisitToTable(
     payload: Payload,
     ref: { organizationId: number; outletId: number },
     input: {
          session: TableSession
          to: { id: number; label: string }
          into: TableSession | null
          note: string
     },
     who: { by: string; staff: number | null },
): Promise<void> {
     const { session, to, into } = input
     const { docs: orders } = await payload.find({
          collection: 'orders',
          where: {
               tenant: { equals: ref.organizationId },
               outlet: { equals: ref.outletId },
               session: { equals: session.id },
          },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const at = new Date().toISOString()
     const target = into ?? session
     for (const order of orders) {
          await payload.update({
               collection: 'orders',
               id: order.id,
               data: {
                    table: to.id,
                    session: target.id,
                    activity: [
                         ...keepActivity(order.activity),
                         {
                              at,
                              status: order.status,
                              by: who.by,
                              staff: who.staff,
                              note: input.note,
                         },
                    ],
               },
               depth: 0,
               overrideAccess: true,
               context: SERVER_WRITE,
          })
     }
     if (!into) {
          await payload.update({
               collection: 'table-sessions',
               id: session.id,
               data: { table: to.id },
               depth: 0,
               overrideAccess: true,
               context: SERVER_WRITE,
          })
          return
     }
     // Joined: the bill asked for stays asked for; this visit is empty now
     if (session.status === 'awaiting_payment' && into.status !== 'awaiting_payment') {
          await payload.update({
               collection: 'table-sessions',
               id: into.id,
               data: { status: 'awaiting_payment' },
               depth: 0,
               overrideAccess: true,
               context: SERVER_WRITE,
          })
     }
     await payload.update({
          collection: 'table-sessions',
          id: session.id,
          data: { status: 'closed', closedAt: at },
          depth: 0,
          overrideAccess: true,
          context: SERVER_WRITE,
     })
}
