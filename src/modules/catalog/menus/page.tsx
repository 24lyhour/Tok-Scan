import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { loadMenu, loadMenuTables } from '../menu/data'
import { parseMenuQuery } from '../menu/query'
import { restaurantClock } from '../menu/schedule'
import { getMenuContext } from '../server/context'
import { MenusWorkspace } from './components/menus-workspace'
import { filterMenus, parseMenusQuery } from './query'
import { menuRows } from './rows'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function menusMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('catalog')
     return { title: m.meta.menus }
}

/**
 * /menu/menus — every menu (Lunch, Dinner…) in one table: schedule, categories, whether guests
 * see it now, default; tabs All / Showing now / Not now, search; add, edit, make default, delete.
 */
export async function MenusPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, organization, outlet, canEdit } = await getMenuContext()
     const query = parseMenusQuery(await searchParams)
     const [{ menus, categories, menuLimit }, tables] = await Promise.all([
          loadMenu(payload, organization, parseMenuQuery({}), outlet.id),
          loadMenuTables(payload, organization.id, outlet.id),
     ])
     const { rows, counts } = filterMenus(
          menuRows(menus, categories, restaurantClock(), tables),
          query,
     )

     return (
          <TranslationsProvider namespaces={['catalog', 'onboarding']}>
               <MenusWorkspace
                    rows={rows}
                    counts={counts}
                    total={menus.length}
                    limit={menuLimit}
                    query={query}
                    base={APP_ROUTES.menuMenus}
                    menuBase={APP_ROUTES.menu}
                    canEdit={canEdit}
                    menus={menus}
                    categories={categories}
                    tables={tables}
                    outletName={outlet.name}
               />
          </TranslationsProvider>
     )
}
