import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { parseListQuery } from '@/shared/lib/list-query'

import { InventoryDenied } from '../components/inventory-denied'
import { InventoryTabs } from '../components/inventory-tabs'
import { RecipesWorkspace } from './components/recipes-workspace'
import { loadRecipes } from './data'
import { RECIPE_TABS } from './query'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function recipesMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventoryRecipes')
     return { title: m.meta.title }
}

/**
 * /inventory/recipes — what each menu dish uses from stock, its cost and margin (Module 17 spec
 * §3.8). Whoever may edit the menu sets recipes (spec §5).
 */
export async function RecipesPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, user, organization, canEdit, can } = await getOrgContext()
     if (!can.viewStock) return <InventoryDenied />
     const query = parseListQuery(await searchParams, RECIPE_TABS)
     const { rows, items } = await loadRecipes(payload, user, organization.id)
     return (
          <TranslationsProvider namespaces={['inventoryRecipes', 'inventoryStockItems']}>
               <InventoryTabs active="recipes" />
               <RecipesWorkspace rows={rows} items={items} query={query} canEdit={canEdit} />
          </TranslationsProvider>
     )
}
