import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { parseListQuery } from '@/shared/lib/list-query'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { ReceiptsWorkspace } from './components/receipts-workspace'
import { loadReceipts } from './data'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function receiptsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryReceipts')
     return { title: m.meta.title }
}

/**
 * /inventory/receipts — goods received at this branch (Module 17 spec §3.5): Receive goods (owner
 * or manager, spec §5) and the latest deliveries.
 */
export async function ReceiptsPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, user, organization, outlet, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const query = parseListQuery(await searchParams, ['all'] as const)
     const data = await loadReceipts(payload, user, {
          organizationId: organization.id,
          outletId: outlet.id,
     })
     return (
          <TranslationsProvider namespaces={['inventoryReceipts', 'inventoryStockItems']}>
               <InventoryTabs active="receipts" />
               <ReceiptsWorkspace {...data} q={query.q} canReceive={can.receiveStock} />
          </TranslationsProvider>
     )
}
