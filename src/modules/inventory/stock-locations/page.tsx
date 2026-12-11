import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { StockLocationsWorkspace } from './components/stock-locations-workspace'
import { loadStockLocations } from './data'

export async function stockLocationsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryStockLocations')
     return { title: m.meta.title }
}

/**
 * /inventory/locations — this branch's stock locations (Module 17 spec §6): list, add, edit,
 * archive, and the usual two for a new branch. The owner changes them (spec §5).
 */
export async function StockLocationsPage() {
     const { payload, user, organization, outlet, canSetUp, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const rows = await loadStockLocations(payload, user, {
          organizationId: organization.id,
          outletId: outlet.id,
     })
     return (
          <TranslationsProvider namespaces={['inventoryStockLocations']}>
               <InventoryTabs active="locations" />
               <StockLocationsWorkspace rows={rows} canEdit={canSetUp} branch={outlet.name} />
          </TranslationsProvider>
     )
}
