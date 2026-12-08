'use server'

import config from '@payload-config'
import { getPayload } from 'payload'

import { ORDER_LIMITS } from '../../collections/orders/constants'
import { guestsPayFirst } from '../../logic/kitchen'
import { priceLines } from '../../logic/price-lines'
import { createOrder } from '../../server/create-order'
import { findTableEntry } from '../../server/table-entry'
import { loadTableMenu } from '../../server/table-menu'
import type { OrderingErrorCode } from '../../validation/errors'
import { placeOrderSchema } from '../../validation/order.schema'

export type PlaceOrderResult =
     | {
            ok: true
            number: string
            /** A pay-first branch: the guest goes on to pay (the kitchen gets it once paid) */
            payFirst: boolean
       }
     | { ok: false; error: OrderingErrorCode }

/**
 * The guest's "Send order" (guide flow 4: the order is created as Pending). Public — the QR code's
 * secret key is the permission. The server checks everything itself: the table, the restaurant is
 * open, each dish is on this table's menu now and not sold out, the choices, and the prices
 * (database prices, never the phone's). Joins the table's current visit, or starts one. At a
 * pay-first branch it is the guest's checkout: held from the kitchen until paid.
 */
export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
     const parsed = placeOrderSchema.safeParse(input)
     if (!parsed.success) {
          return {
               ok: false,
               error: parsed.error.issues.some((i) => i.path[0] === 'lines')
                    ? 'emptyCart'
                    : 'generic',
          }
     }
     const { org, table: label, key, lines, note } = parsed.data
     const payload = await getPayload({ config })

     const entry = await findTableEntry(payload, { orgSlug: org, label, key })
     if (entry.kind === 'notFound' || entry.kind === 'invalid')
          return { ok: false, error: 'invalidTable' }
     if (entry.kind === 'unavailable') return { ok: false, error: 'unavailable' }
     const { organization, outlet, table } = entry
     const tenant = { tenant: { equals: organization.id } }

     // Anti-spam: a few guest orders per table in a short time (staff orders don't count)
     const since = new Date(Date.now() - ORDER_LIMITS.burstMinutes * 60_000).toISOString()
     const { totalDocs: recent } = await payload.count({
          collection: 'orders',
          where: {
               ...tenant,
               table: { equals: table.id },
               source: { equals: 'qr' },
               placedAt: { greater_than: since },
          },
          overrideAccess: true,
     })
     if (recent >= ORDER_LIMITS.burst) return { ok: false, error: 'tooMany' }

     const { dishes } = await loadTableMenu(payload, organization.id, table)
     const priced = priceLines(lines, dishes)
     if (!priced.ok) return priced
     const payFirst = guestsPayFirst(outlet)
     try {
          const { number } = await createOrder(
               payload,
               { organization, outlet, table },
               { lines: priced.lines, note, source: 'qr', by: `Guest · ${table.label}`, payFirst },
          )
          return { ok: true, number, payFirst }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Ordering: placing an order failed' })
          return { ok: false, error: 'generic' }
     }
}
