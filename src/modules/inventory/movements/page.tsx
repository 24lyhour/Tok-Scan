import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { MovementsWorkspace } from './components/movements-workspace'
import { loadMovements } from './data'
import { parseMovementsFilter } from './query'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function movementsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryMovements')
     return { title: m.meta.title }
}

/** /inventory/movements — this branch's stock ledger (Module 17 spec §3.3, §6), with filters. */
export async function MovementsPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, user, organization, outlet, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const filter = parseMovementsFilter(await searchParams)
     const data = await loadMovements(
          payload,
          user,
          { organizationId: organization.id, outletId: outlet.id },
          filter,
     )
     return (
          <TranslationsProvider
               namespaces={['inventoryMovements', 'inventoryStock', 'inventoryStockItems']}
          >
               <InventoryTabs active="movements" />
               <MovementsWorkspace {...data} filter={filter} />
          </TranslationsProvider>
     )
}
