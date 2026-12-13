import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { StockWorkspace } from './components/stock-workspace'
import { loadStock, loadStockEverywhere } from './data'
import { parseStockQuery } from './query'

export async function stockMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryStock')
     return { title: m.meta.title }
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/**
 * /inventory/stock — this branch's stock (Module 17 spec §6): on hand per item and location (tabs
 * All / Low / Below zero, search), its value, Adjust stock (owner or manager, spec §5), the latest
 * ledger lines; with 2+ outlets, "All outlets" shows every outlet's stock side by side.
 */
export async function StockPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, user, organization, outlet, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const params = await searchParams
     const query = parseStockQuery(params)
     // This outlet per location, or ?outlets=all: every outlet side by side (all locations added up)
     const everywhere = params.outlets === 'all'
     const [data, all, outletCount] = await Promise.all([
          loadStock(payload, user, { organizationId: organization.id, outletId: outlet.id }),
          everywhere ? loadStockEverywhere(payload, user, organization.id) : null,
          payload
               .count({
                    collection: 'outlets',
                    where: { tenant: { equals: organization.id } },
                    overrideAccess: true,
               })
               .then((r) => r.totalDocs),
     ])
     return (
          <TranslationsProvider namespaces={['inventoryStock', 'inventoryStockItems']}>
               <InventoryTabs active="stock" />
               <StockWorkspace
                    {...data}
                    everywhere={all}
                    outletCount={outletCount}
                    query={query}
                    canAdjust={can.receiveStock}
                    branch={outlet.name}
               />
          </TranslationsProvider>
     )
}
