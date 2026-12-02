import 'server-only'

import type { Payload } from 'payload'

import { startOfRestaurantDay } from '@/modules/ordering/rules'
import type { Order } from '@/payload-types'
import type { Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'

import {
     choiceOf,
     dayOf,
     periodsOf,
     salesReport,
     SOLD_STATUSES,
     type Period,
     type ReportOrder,
     type SalesReport,
} from '../logic/sales-report'
import { categoriesOf } from './categories'
import { dishOf } from './dish'

type User = { id: number; collection: 'users' } & object

/**
 * One branch's Sales Reports page (guide p.16): its sold orders in the chosen period and the
 * period before, each dish with its category. Read as the signed-in owner/admin (access rules
 * apply), never with overrideAccess.
 */
export async function loadSalesReport(
     payload: Payload,
     user: User,
     outletId: number,
     /** The page address: ?range=7d, or ?range=custom&from=…&to=… */
     params: { range?: unknown; from?: unknown; to?: unknown },
     locale: Locale,
): Promise<SalesReport & { today: string }> {
     const now = Date.now()
     const startOfToday = startOfRestaurantDay(new Date(now)).getTime()
     const choice = choiceOf(params, startOfToday)
     const periods = periodsOf(choice, now, startOfToday)
     const read = { depth: 0, pagination: false, user, overrideAccess: false } as const

     const soldIn = (period: Period) =>
          payload.find({
               collection: 'orders',
               where: {
                    outlet: { equals: outletId },
                    status: { in: [...SOLD_STATUSES] },
                    placedAt: {
                         greater_than_equal: new Date(period.from).toISOString(),
                         less_than: new Date(period.to).toISOString(),
                    },
               },
               select: {
                    status: true,
                    subtotal: true,
                    serviceCharge: true,
                    vat: true,
                    total: true,
                    placedAt: true,
                    items: true,
               },
               ...read,
          })
     const [current, previous] = await Promise.all([
          soldIn(periods.current),
          soldIn(periods.previous),
     ])

     // Each dish's category, by name in the reader's language (deleted dishes have none)
     const categoryOf = await categoriesOf(
          payload,
          user,
          current.docs.flatMap((o) => (o.items ?? []).flatMap((i) => relationId(i.product) ?? [])),
          locale,
     )

     const toReportOrder = (
          o: Pick<
               Order,
               | 'id'
               | 'status'
               | 'subtotal'
               | 'serviceCharge'
               | 'vat'
               | 'total'
               | 'placedAt'
               | 'items'
          >,
     ): ReportOrder => ({
          status: o.status,
          subtotal: o.subtotal,
          serviceCharge: o.serviceCharge,
          vat: o.vat,
          total: o.total,
          placedAt: new Date(o.placedAt).getTime(),
          lines: (o.items ?? []).map((item, index) => {
               const dish = dishOf(item, o.id, index, locale)
               return {
                    key: dish.key,
                    name: dish.name,
                    category: dish.productId ? (categoryOf.get(dish.productId) ?? null) : null,
                    quantity: item.quantity,
                    revenue: item.lineTotal,
               }
          }),
     })

     return {
          ...salesReport({
               choice,
               now,
               startOfToday,
               current: current.docs.map(toReportOrder),
               previous: previous.docs.map(toReportOrder),
          }),
          today: dayOf(startOfToday),
     }
}
