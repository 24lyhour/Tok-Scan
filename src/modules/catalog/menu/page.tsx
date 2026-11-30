import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { MediaLibrary } from '@/modules/media'

import { getMenuContext } from '../server/context'
import { MenuWorkspace } from './components/menu-workspace'
import { loadMenu, loadMenuTables } from './data'
import { menuRows } from '../menus/rows'
import { parseMenuQuery } from './query'
import { restaurantClock } from './schedule'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function menuMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('catalog')
     return { title: m.meta.title }
}

/** /menu — the restaurant's menu: categories and dishes (Module 8, guide p.9). */
export async function MenuPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, organization, outlet, canEdit } = await getMenuContext()
     const query = parseMenuQuery(await searchParams)
     const [data, tables] = await Promise.all([
          loadMenu(payload, organization, query),
          loadMenuTables(payload, organization.id, outlet.id),
     ])
     const design = (await getTranslations('templates')).m

     return (
          <TranslationsProvider namespaces={['catalog', 'onboarding']}>
               <MediaLibrary>
                    <MenuWorkspace
                         data={data}
                         query={query}
                         base={APP_ROUTES.menu}
                         canEdit={canEdit}
                         exchangeRate={outlet.currency?.exchangeRate ?? 4100}
                         design={{ href: APP_ROUTES.menuDesign, label: design.open }}
                         tables={tables}
                         outletName={outlet.name}
                         // "All menus" shows every menu as a table (categories per menu, on now)
                         menuRows={
                              query.menu === null
                                   ? menuRows(
                                          data.menus,
                                          data.categories,
                                          restaurantClock(),
                                          tables,
                                     )
                                   : []
                         }
                    />
               </MediaLibrary>
          </TranslationsProvider>
     )
}
