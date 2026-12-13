import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { MediaLibrary } from '@/modules/media'

import { exchangeRateNow } from '@/modules/payment-methods'
import { getPublicOrigin } from '@/modules/tenancy'
import { buildTableQrUrl } from '@/modules/tables/rules'

import { getMenuContext, type MenuContext } from '../server/context'
import { MenuWorkspace } from './components/menu-workspace'
import type { PreviewTable } from './components/preview-guest-button'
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
     const [data, tables, previewTables] = await Promise.all([
          loadMenu(payload, organization, query, outlet.id),
          loadMenuTables(payload, organization.id, outlet.id),
          loadPreviewTables(payload, organization, outlet.id),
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
                         exchangeRate={await exchangeRateNow(payload, outlet)}
                         design={{ href: APP_ROUTES.menuDesign, label: design.open }}
                         tables={tables}
                         outletName={outlet.name}
                         previewTables={previewTables}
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

/**
 * Preview as guest (decided 2026-12-07): this branch's active tables, each with its real guest page
 * (the window adds `&preview=1` for "Look only")
 */
async function loadPreviewTables(
     payload: MenuContext['payload'],
     organization: { id: number; slug: string },
     outletId: number,
): Promise<PreviewTable[]> {
     const origin = await getPublicOrigin()
     const { docs } = await payload.find({
          collection: 'tables',
          where: {
               tenant: { equals: organization.id },
               outlet: { equals: outletId },
               active: { not_equals: false },
          },
          sort: 'number',
          select: { label: true, qrKey: true },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return docs.map((t) => {
          return {
               id: t.id,
               label: t.label,
               url: buildTableQrUrl(origin, organization.slug, t.label, t.qrKey),
          }
     })
}
