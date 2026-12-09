import 'server-only'

import type { Payload } from 'payload'

import type { Outlet } from '@/payload-types'
import { isTranslatedText, pickText } from '@/shared/i18n/translated-text'

import { ORDER_LIMITS } from '../collections/orders/constants'
import { SERVER_WRITE } from '../collections/server-write'
import { isActive, STATUS_TIME_FIELD } from '../logic/lifecycle'
import { lineTotal, orderTotals, taxesFor, taxSettingsOf } from '../logic/totals'
import { keepActivity } from './visits'

export type ChangeItemsResult = 'changed' | 'notChangeable' | 'notFound'

/**
 * New quantities for some items of one of this branch's orders, not paid yet (POS Edit, decision
 * 2026-12-04): 0 takes a dish off; nothing left → the order is Cancelled. Its money is worked out
 * again (the branch's service charge and VAT; no service charge without a table), and its activity
 * says what changed, who and why ("Fish Amok 2 → 1 · Guest changed their mind · ✓ Sokha"). The
 * CALLER checks who may (and any approval) — this writes as tok-scan's server.
 */
export async function changeOrderItems(
     payload: Payload,
     ref: { organizationId: number; outlet: Outlet; orderId: number },
     changes: readonly { item: number; quantity: number }[],
     who: { by: string; staff: number | null; note: string },
): Promise<ChangeItemsResult> {
     const { docs } = await payload.find({
          collection: 'orders',
          where: {
               id: { equals: ref.orderId },
               tenant: { equals: ref.organizationId },
               outlet: { equals: ref.outlet.id },
          },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const order = docs[0]
     if (!order) return 'notFound'
     if (!isActive(order.status) || order.paidAt) return 'notChangeable'
     const items = order.items ?? []
     const wanted = new Map(changes.map((c) => [c.item, c.quantity]))
     if (
          changes.some(
               (c) =>
                    !items[c.item] ||
                    !Number.isInteger(c.quantity) ||
                    c.quantity < 0 ||
                    c.quantity > ORDER_LIMITS.quantity,
          )
     ) {
          return 'notChangeable'
     }

     const what = items.flatMap((item, i) => {
          const to = wanted.get(i)
          if (to === undefined || to === item.quantity) return []
          const name = isTranslatedText(item.name) ? pickText(item.name, 'en') : '?'
          return [`${name} ${item.quantity} → ${to}`]
     })
     const note = [what.join(', '), who.note].filter(Boolean).join(' · ')
     const kept = items
          .map((item, i) => {
               const quantity = wanted.get(i) ?? item.quantity
               return { ...item, quantity, lineTotal: lineTotal(item.unitPrice, quantity) }
          })
          .filter((item) => item.quantity > 0)
     const at = new Date().toISOString()
     const entry = { at, by: who.by, staff: who.staff, note }

     if (kept.length === 0) {
          await payload.update({
               collection: 'orders',
               id: order.id,
               data: {
                    status: 'cancelled',
                    [STATUS_TIME_FIELD.cancelled]: at,
                    activity: [
                         ...keepActivity(order.activity),
                         { ...entry, status: 'cancelled' as const },
                    ],
               },
               depth: 0,
               overrideAccess: true,
               context: SERVER_WRITE,
          })
          return 'changed'
     }
     const taxes = taxSettingsOf(ref.outlet.taxes)
     await payload.update({
          collection: 'orders',
          id: order.id,
          data: {
               items: kept,
               ...orderTotals(
                    kept,
                    taxesFor(taxes, order.type === 'takeaway' ? 'takeaway' : 'dine_in'),
               ),
               activity: [...keepActivity(order.activity), { ...entry, status: order.status }],
          },
          depth: 0,
          overrideAccess: true,
          context: SERVER_WRITE,
     })
     return 'changed'
}
