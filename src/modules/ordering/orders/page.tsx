import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { loadOutletTables } from '@/modules/tables'
import { getOrgContext, getPublicOrigin } from '@/modules/tenancy'
import { shiftsFor } from '@/modules/tenancy/rules'
import { LiveRefresh } from '@/shared/components/live-refresh'

import { KitchenAutoPrint } from '../kitchen/components/kitchen-auto-print'
import { autoPrintsKitchen, forKitchenTicket } from '../logic/kitchen'
import { OrdersWorkspace } from './components/orders-workspace'
import { loadOutletOrders } from './data'

export async function ordersMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('ordering')
     return { title: m.staff.metaTitle }
}

/**
 * /orders — the branch's orders (Module 1 + guide p.10), in three parts: the floor plan with a
 * marker on every table that needs staff, the order tasks (New · Preparing · Ready · Served), and
 * the chosen order's detail with its next step. Updates every 10 seconds.
 */
export async function OrdersPage() {
     const { payload, user, organization, outlet, can } = await getOrgContext()
     const { locale } = await getTranslations('ordering')
     const qr = { origin: await getPublicOrigin(), orgSlug: organization.slug }
     const [tables, { orders, sessions, earlier }] = await Promise.all([
          loadOutletTables(payload, outlet.id, qr),
          loadOutletOrders(payload, user, outlet.id, locale, shiftsFor(organization, outlet)),
     ])

     return (
          <TranslationsProvider namespaces={['ordering', 'tables']}>
               <LiveRefresh />
               {/* Settings → Printer: a paper ticket for each new order (on a device that prints) */}
               <KitchenAutoPrint
                    ids={orders.filter(forKitchenTicket).map((o) => o.id)}
                    on={autoPrintsKitchen(outlet)}
               />
               <OrdersWorkspace
                    tables={tables}
                    orders={orders}
                    sessions={sessions}
                    // Left open from earlier days: a banner pointing to the POS (Earlier days)
                    earlier={earlier}
                    // Every order step: the owner, or staff who may work orders (guide p.17)
                    canEdit={can.workOrders}
                    // Take payment → Billing (Module 3): the owner, Manager, Cashier
                    canPay={can.processPayments}
               />
          </TranslationsProvider>
     )
}
