import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { StockItemsWorkspace } from './components/stock-items-workspace'
import { loadStockGroupOptions } from '../stock-groups/data'
import { loadStockItems } from './data'
import { parseStockItemsQuery } from './query'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function stockItemsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryStockItems')
     return { title: m.meta.title }
}

/**
 * /inventory/items — the organization's stock items (Module 17 spec §6): list by group, add, edit,
 * archive. Everyone with access sees them; the owner changes them (spec §5).
 */
export async function StockItemsPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, user, organization, outlet, canSetUp, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const params = await searchParams
     // This outlet's items (Available in), or every outlet's with ?outlets=all
     const everywhere = params.outlets === 'all'
     const [rows, groups, outlets] = await Promise.all([
          loadStockItems(payload, user, organization.id, everywhere ? null : outlet.id),
          loadStockGroupOptions(payload, user, organization.id),
          payload.find({
               collection: 'outlets',
               where: { tenant: { equals: organization.id } },
               sort: 'createdAt',
               select: { name: true },
               pagination: false,
               depth: 0,
               overrideAccess: true,
          }),
     ])
     const query = parseStockItemsQuery(
          params,
          groups.map((g) => g.id),
     )
     return (
          <TranslationsProvider namespaces={['inventoryStockItems']}>
               <InventoryTabs active="items" />
               <StockItemsWorkspace
                    rows={rows}
                    groups={groups}
                    query={query}
                    canEdit={canSetUp}
                    outlets={outlets.docs.map((o) => ({ id: o.id, name: o.name }))}
                    outlet={{ id: outlet.id, name: outlet.name }}
                    everywhere={everywhere}
               />
          </TranslationsProvider>
     )
}
