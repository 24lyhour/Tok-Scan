import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { MediaLibrary } from '@/modules/media'

import { loadMenu } from '../menu/data'
import { parseMenuQuery } from '../menu/query'
import { getMenuContext } from '../server/context'
import { ProductsWorkspace } from './components/products-workspace'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function productsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('catalog')
     return { title: m.meta.products }
}

/** /menu/products — every product, with status tabs, search and a category filter (Module 8). */
export async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
     const { payload, organization, outlet, canEdit } = await getMenuContext()
     const query = parseMenuQuery(await searchParams)
     const data = await loadMenu(payload, organization, query)
     return (
          <TranslationsProvider namespaces={['catalog']}>
               <MediaLibrary>
                    <ProductsWorkspace
                         data={data}
                         query={query}
                         base={APP_ROUTES.menuProducts}
                         canEdit={canEdit}
                         exchangeRate={
                              outlet.currency?.exchangeRate ?? OUTLET_DEFAULTS.exchangeRate
                         }
                    />
               </MediaLibrary>
          </TranslationsProvider>
     )
}
