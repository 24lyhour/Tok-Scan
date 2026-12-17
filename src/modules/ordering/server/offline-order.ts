import 'server-only'

import type { OrgContext } from '@/modules/tenancy'
import type { TableSession } from '@/payload-types'
import { formatMoney } from '@/shared/i18n/format'
import { pickText, type TranslatedText } from '@/shared/i18n/translated-text'
import { relationId } from '@/shared/lib/payload'

import type { OrderStatus, OrderType } from '../collections/orders/constants'
import { SERVER_WRITE } from '../collections/server-write'
import { nextStatus, STATUS_TIME_FIELD } from '../logic/lifecycle'
import type { PricedLine } from '../logic/price-lines'
import { lineTotal, type TaxSettings } from '../logic/totals'
import { createOrder, type OfflineKitchen } from './create-order'
import { loadStaffMenu } from './table-menu'
import { keepActivity } from './visits'

type Ctx = Pick<OrgContext, 'payload' | 'organization' | 'outlet' | 'member'>

/** One dish of a sale made with no internet: what the POS charged, from its saved menu */
export type OfflineLine = {
     dish: number
     name: TranslatedText
     options: { group: TranslatedText; choice: TranslatedText; priceDelta: number }[]
     unitPrice: number
     quantity: number
     note: string
}

export type OfflineOrder = {
     /** The device's id for the sale */
     id: string
     /** When it was sold (the device's clock) */
     at: Date
     type: OrderType
     /** A round at a table (its id): joins the table's visit, as any order there */
     tableId?: number | null
     guestTag: string
     note: string
     lines: OfflineLine[]
     /** The service charge and VAT the POS charged (its saved branch settings) */
     taxes: TaxSettings
     /** Who sold it (the name the POS had) */
     by: string
     /** How far the kitchen got (the offline POS's Kitchen tab); none: served (handed over) */
     kitchen?: OfflineKitchen
}

/** The order an offline sale was saved as, if it was sent already */
export async function findOfflineOrder(
     { payload, organization }: Pick<Ctx, 'payload' | 'organization'>,
     offlineId: string,
): Promise<{ id: number; number: string; session: TableSession } | null> {
     const { docs } = await payload.find({
          collection: 'orders',
          where: { tenant: { equals: organization.id }, offlineId: { equals: offlineId } },
          limit: 1,
          pagination: false,
          depth: 0,
          select: { number: true, session: true },
          overrideAccess: true,
     })
     const order = docs[0]
     const sessionId = relationId(order?.session)
     if (!order || !sessionId) return null
     const session = await payload.findByID({
          collection: 'table-sessions',
          id: sessionId,
          depth: 0,
          overrideAccess: true,
     })
     return { id: order.id, number: order.number, session }
}

/**
 * Saves a sale the POS made with no internet (billing offline/), once the internet is back: its
 * own bill with no table — or, a round at a table, on the table's visit — already handed over
 * (Served — the kitchen had its printed ticket), at the time it was sold. The guest paid what the POS showed, so the lines keep the POS's prices
 * and taxes; a price that differs from today's menu is written in the order's activity, for the
 * owner to see. A dish deleted since is kept by name only. The caller has checked who may sell.
 * Sending the same sale twice returns the first one (`offlineId` is unique).
 */
export async function placeOfflineOrder(
     ctx: Ctx,
     sale: OfflineOrder,
     /** The activity note: "Offline sale" in the restaurant's words */
     label: string,
): Promise<{ id: number; number: string; session: TableSession }> {
     const { payload, organization, outlet, member } = ctx
     const sent = await findOfflineOrder(ctx, sale.id)
     if (sent) return sent

     const [{ dishes }, table] = await Promise.all([
          loadStaffMenu(payload, organization.id, outlet.id),
          sale.tableId
               ? payload
                      .find({
                           collection: 'tables',
                           where: {
                                tenant: { equals: organization.id },
                                outlet: { equals: outlet.id },
                                id: { equals: sale.tableId },
                           },
                           limit: 1,
                           pagination: false,
                           depth: 0,
                           overrideAccess: true,
                      })
                      .then((r) => r.docs[0] ?? null)
               : null,
     ])
     // The table was deleted since: never on another branch's table, nor lost (sent again later)
     if (sale.tableId && !table) throw new Error('Ordering: the offline round’s table is gone')
     const differs: string[] = []
     const lines: PricedLine[] = sale.lines.map((line) => {
          const dish = dishes.get(line.dish)
          const menuPrice = dish
               ? dish.price + line.options.reduce((sum, o) => sum + o.priceDelta, 0)
               : null
          if (menuPrice !== null && Math.abs(menuPrice - line.unitPrice) >= 0.005) {
               differs.push(
                    `${pickText(line.name, 'en')} ${formatMoney(line.unitPrice, 'USD', { cents: true })} (${formatMoney(menuPrice, 'USD', { cents: true })})`,
               )
          }
          return {
               // Still on the menu: linked (stock, reports by dish); deleted since: the name only
               product: dish ? dish.id : null,
               name: line.name,
               options: line.options,
               unitPrice: line.unitPrice,
               quantity: line.quantity,
               note: line.note,
               lineTotal: lineTotal(line.unitPrice, line.quantity),
          }
     })

     try {
          const saved = await createOrder(
               payload,
               { organization, outlet, table },
               {
                    lines,
                    note: sale.note,
                    source: 'waiter',
                    by: sale.by,
                    staff: member?.id ?? null,
                    servedAtOnce: !sale.kitchen || sale.kitchen.status === 'served',
                    type: sale.type,
                    guestTag: sale.guestTag,
                    taxes: sale.taxes,
                    offline: {
                         id: sale.id,
                         at: sale.at,
                         note: [label, ...differs].join(' · ').slice(0, 500),
                         kitchen: sale.kitchen,
                    },
               },
          )
          const session = await payload.findByID({
               collection: 'table-sessions',
               id: saved.sessionId,
               depth: 0,
               overrideAccess: true,
          })
          return { id: saved.id, number: saved.number, session }
     } catch (error) {
          // Sent at the same moment from another tab: that one saved it
          const again = await findOfflineOrder(ctx, sale.id)
          if (again) return again
          throw error
     }
}

/** In the kitchen still (not served, not finished, not cancelled) */
const IN_PROGRESS: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready']

/**
 * A table paid with no internet: the orders on the bill the guest paid that are still in the
 * kitchen online (the Kitchen Display couldn't be told) are served — at the time paid, each step
 * in the activity with "Offline sale" — so the bill can be taken. Only those `orderIds` of that
 * visit, not paid. The caller has checked who may work orders.
 */
export async function serveOfflineOrders(
     { payload, organization, outlet, member }: Ctx,
     done: { sessionId: number; orderIds: readonly number[]; at: Date; by: string; note: string },
): Promise<void> {
     if (!done.orderIds.length) return
     const { docs } = await payload.find({
          collection: 'orders',
          where: {
               tenant: { equals: organization.id },
               outlet: { equals: outlet.id },
               session: { equals: done.sessionId },
               id: { in: [...done.orderIds] },
               status: { in: IN_PROGRESS },
          },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const at = done.at.toISOString()
     for (const order of docs) {
          if (order.paidAt) continue
          const steps: OrderStatus[] = []
          for (let s = nextStatus(order.status); s; s = nextStatus(s)) {
               steps.push(s)
               if (s === 'served') break
          }
          await payload.update({
               collection: 'orders',
               id: order.id,
               data: {
                    status: 'served',
                    ...Object.fromEntries(steps.map((s) => [STATUS_TIME_FIELD[s], at])),
                    activity: [
                         ...keepActivity(order.activity),
                         ...steps.map((status) => ({
                              at,
                              status,
                              by: done.by,
                              staff: member?.id ?? null,
                              note: done.note,
                         })),
                    ],
               },
               depth: 0,
               overrideAccess: true,
               context: SERVER_WRITE,
          })
     }
}
