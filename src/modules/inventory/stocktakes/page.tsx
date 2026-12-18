import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { StocktakesWorkspace } from './components/stocktakes-workspace'
import { loadStocktakes } from './data'
import { parseStocktakeQuery } from './query'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function stocktakesMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryStocktakes')
     return { title: m.meta.title }
}

/**
 * /inventory/stocktakes — count a location (Module 17 spec §3.7, §4.3): New count, Count (saved as
 * staff go), Review & complete (stock set to what was counted), Cancel; every count of this branch
 * with what it found. Counting is for the owner or a manager (spec §5: moveStock).
 */
export async function StocktakesPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, user, organization, outlet, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const query = parseStocktakeQuery(await searchParams)
     const data = await loadStocktakes(payload, user, {
          organizationId: organization.id,
          outletId: outlet.id,
     })
     return (
          <TranslationsProvider namespaces={['inventoryStocktakes', 'inventoryStockItems']}>
               <InventoryTabs active="stocktakes" />
               <StocktakesWorkspace {...data} query={query} canEdit={can.moveStock} />
          </TranslationsProvider>
     )
}
