import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { InventoriesWorkspace } from './components/inventories-workspace'
import { loadInventories } from './data'

export async function inventoriesMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventory')
     return { title: m.meta.title }
}

/** /inventory — the organization's inventories: list, add, delete. */
export async function InventoriesPage() {
     const { payload, user, organization, canEdit } = await getOrgContext()
     const rows = await loadInventories(payload, user, organization.id)
     return (
          <TranslationsProvider namespaces={['inventory']}>
               <InventoriesWorkspace rows={rows} canEdit={canEdit} />
          </TranslationsProvider>
     )
}
