import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { loadMenu } from '../menu/data'
import { parseMenuQuery } from '../menu/query'
import { getMenuContext } from '../server/context'
import { CategoriesWorkspace } from './components/categories-workspace'
import { filterCategories, parseCategoriesQuery } from './query'

export async function categoriesMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('catalog')
     return { title: m.meta.categories }
}

/** /menu/categories — every category: status tabs, search, menus, products; add, edit, delete. */
type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function CategoriesPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, organization, outlet, canEdit } = await getMenuContext()
     const query = parseCategoriesQuery(await searchParams)
     // Every outlet's categories, each with the outlets that have it (Available in)
     const { categories, menus, branches } = await loadMenu(
          payload,
          organization,
          parseMenuQuery({ outlets: 'all' }),
          outlet.id,
     )
     const { rows, counts } = filterCategories(categories, query)
     return (
          <TranslationsProvider namespaces={['catalog']}>
               <CategoriesWorkspace
                    categories={rows}
                    counts={counts}
                    query={query}
                    base={APP_ROUTES.menuCategories}
                    menus={menus}
                    outlets={branches}
                    currentOutlet={outlet.id}
                    canEdit={canEdit}
                    productsBase={APP_ROUTES.menuProducts}
               />
          </TranslationsProvider>
     )
}
