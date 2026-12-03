import { OrdersPage } from '@/modules/ordering'
import { getOrgContext } from '@/modules/tenancy'

import { BillingTabs } from '../components/billing-tabs'

/**
 * /orders with the counter tabs on top (POS · Orders · Paid today · Cash drawer), so a cashier
 * moves between the POS and the Orders page without losing them. Staff who don't take payments
 * (kitchen, waiters) get the Orders page alone.
 */
export async function CounterOrdersPage() {
     const { can } = await getOrgContext()
     if (!can.processPayments) return <OrdersPage />
     return (
          <div className="space-y-5">
               <BillingTabs active="orders" />
               <OrdersPage />
          </div>
     )
}
