import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { shiftsFor } from '@/modules/tenancy/rules'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { ProductStockWorkspace } from './components/product-stock-workspace'
import { loadProductStock } from './data'
import { parseProductStockQuery, parseSoldPeriod } from './query'

export async function productStockMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryProducts')
     return { title: m.meta.title }
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/**
 * /inventory/products — every dish and the portions this branch can still make from its sales
 * location's stock (recipe ÷ on hand), the item that runs out first; tabs All / Low / Out / No
 * recipe, search, pages — and the portions sold today / in the last 7 days (POS + QR menu).
 */
export async function ProductStockPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, user, organization, outlet, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const params = await searchParams
     const query = parseProductStockQuery(params)
     const period = parseSoldPeriod(params.sold)
     const data = await loadProductStock(
          payload,
          user,
          { organizationId: organization.id, outletId: outlet.id },
          { period, shifts: shiftsFor(organization, outlet) },
     )
     return (
          <TranslationsProvider namespaces={['inventoryProducts', 'inventoryStockItems']}>
               <InventoryTabs active="products" />
               <ProductStockWorkspace
                    {...data}
                    query={query}
                    branch={outlet.name}
                    period={period}
               />
          </TranslationsProvider>
     )
}
