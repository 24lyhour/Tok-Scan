import type { CollectionAfterChangeHook } from 'payload'

import type { Order } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { isSoldStatus } from '../logic/stock'
import { returnSoldStock, type SoldOrder, takeSoldStock } from '../server/stock-writes'

/** An order as the stock deduction needs it */
function soldOrderOf(doc: Order): SoldOrder | null {
     const tenant = relationId(doc.tenant)
     const outlet = relationId(doc.outlet)
     if (!tenant || !outlet) return null
     const last = doc.activity?.[doc.activity.length - 1]
     return {
          id: doc.id,
          number: doc.number,
          tenant,
          outlet,
          items: (doc.items ?? []).map((l) => ({
               product: relationId(l.product) ?? null,
               quantity: l.quantity,
          })),
          by: last?.by || 'tok-scan',
          staff: relationId(last?.staff) ?? null,
     }
}

/**
 * The orders collection's hook for stock (Module 17 spec §4.4), whatever moved the order — the
 * Orders page, the kitchen, the POS (served at once), a void: an order that reaches the guest
 * (served / completed) takes its dishes' recipes out of stock; one voided after that puts them
 * back — in the same transaction as the order's change.
 */
export const orderStockHook: CollectionAfterChangeHook<Order> = async ({
     doc,
     previousDoc,
     operation,
     req,
}) => {
     const wasSold = operation === 'update' && isSoldStatus(previousDoc?.status)
     const sold = isSoldStatus(doc.status)
     if (sold === wasSold && !(wasSold && doc.status === 'cancelled')) return doc
     const order = soldOrderOf(doc)
     if (!order) return doc
     // Inside the order's own update (`req`): its status and its stock change together
     if (sold && !wasSold) await takeSoldStock(req.payload, order, req)
     else if (wasSold && doc.status === 'cancelled') await returnSoldStock(req.payload, order, req)
     return doc
}
