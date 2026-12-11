import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { ProductStockWorkspace } from './components/product-stock-workspace'
import { loadProductStock } from './data'
import { parseProductStockQuery } from './query'

export async function productStockMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryProducts')
     return { title: m.meta.title }
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/**
 * /inventory/products — every dish and the portions this branch can still make from its sales
 * location's stock (recipe ÷ on hand), the item that runs out first; tabs All / Low / Out / No
 * recipe, search, pages.
 */
export async function ProductStockPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, user, organization, outlet, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const query = parseProductStockQuery(await searchParams)
     const data = await loadProductStock(payload, user, {
          organizationId: organization.id,
          outletId: outlet.id,
     })
     return (
          <TranslationsProvider namespaces={['inventoryProducts', 'inventoryStockItems']}>
               <InventoryTabs active="products" />
               <ProductStockWorkspace {...data} query={query} branch={outlet.name} />
          </TranslationsProvider>
     )
}
