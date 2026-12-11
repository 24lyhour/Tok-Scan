import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { TransfersWorkspace } from './components/transfers-workspace'
import { loadTransfers } from './data'
import { parseTransferQuery } from './query'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function transfersMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryTransfers')
     return { title: m.meta.title }
}

/**
 * /inventory/transfers — stock moved between this branch's locations or to / from another branch
 * (Module 17 spec §3.6): New transfer, Incoming to receive, On the way to cancel (owner or manager,
 * spec §5), every transfer of this branch.
 */
export async function TransfersPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, user, organization, outlet, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const query = parseTransferQuery(await searchParams)
     const data = await loadTransfers(payload, user, {
          organizationId: organization.id,
          outletId: outlet.id,
     })
     return (
          <TranslationsProvider namespaces={['inventoryTransfers', 'inventoryStockItems']}>
               <InventoryTabs active="transfers" />
               <TransfersWorkspace {...data} query={query} canEdit={can.moveStock} />
          </TranslationsProvider>
     )
}
