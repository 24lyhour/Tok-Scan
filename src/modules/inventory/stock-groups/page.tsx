import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { StockGroupsWorkspace } from './components/stock-groups-workspace'
import { loadStockGroups } from './data'

export async function stockGroupsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryStockGroups')
     return { title: m.meta.title }
}

/**
 * /inventory/groups — the restaurant's own groups of stock items (Module 17 spec §3.1): list, add,
 * rename, delete, and the usual ones for a new restaurant. The owner changes them (spec §5 🛡).
 */
export async function StockGroupsPage() {
     const { payload, user, organization, canSetUp, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const rows = await loadStockGroups(payload, user, organization.id)
     return (
          <TranslationsProvider namespaces={['inventoryStockGroups']}>
               <InventoryTabs active="groups" />
               <StockGroupsWorkspace rows={rows} canEdit={canSetUp} />
          </TranslationsProvider>
     )
}
