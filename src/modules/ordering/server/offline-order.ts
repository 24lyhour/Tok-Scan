import 'server-only'

import type { OrgContext } from '@/modules/tenancy'
import type { TableSession } from '@/payload-types'
import { formatMoney } from '@/shared/i18n/format'
import { pickText, type TranslatedText } from '@/shared/i18n/translated-text'
import { relationId } from '@/shared/lib/payload'

import type { OrderType } from '../collections/orders/constants'
import type { PricedLine } from '../logic/price-lines'
import { lineTotal, type TaxSettings } from '../logic/totals'
import { createOrder } from './create-order'
import { loadStaffMenu } from './table-menu'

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
     guestTag: string
     note: string
     lines: OfflineLine[]
     /** The service charge and VAT the POS charged (its saved branch settings) */
     taxes: TaxSettings
     /** Who sold it (the name the POS had) */
     by: string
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
 * own bill with no table, already handed over (Served — the kitchen had its printed ticket), at
 * the time it was sold. The guest paid what the POS showed, so the lines keep the POS's prices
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

     const { dishes } = await loadStaffMenu(payload, organization.id, outlet.id)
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
               { organization, outlet, table: null },
               {
                    lines,
                    note: sale.note,
                    source: 'waiter',
                    by: sale.by,
                    staff: member?.id ?? null,
                    servedAtOnce: true,
                    type: sale.type,
                    guestTag: sale.guestTag,
                    taxes: sale.taxes,
                    offline: {
                         id: sale.id,
                         at: sale.at,
                         note: [label, ...differs].join(' · ').slice(0, 500),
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
