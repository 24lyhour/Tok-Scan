import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { Printer } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import {
     canPrintQr,
     getOnboardingContext,
     getPublicOrigin,
     goLiveRows,
     onboardingRoutes,
} from '@/modules/tenancy'
import { TableTabs } from '@/shared/components/tok-scan-table'
import { Card } from '@/shared/components/ui/card'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { localizeDigits } from '@/shared/i18n/format'

import { QrBoard } from '../codes/components/qr-board'
import { getTablesContext } from '../server/context'
import { FloorWorkspace } from './components/floor-workspace'
import { floorOf, loadMenuOptions, loadOutletTables } from './data'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** The page's two tabs: the floor plan, and how many tables + their QR codes (?view=qr) */
const VIEWS = ['floor', 'qr'] as const
type View = (typeof VIEWS)[number]
const viewHref = (view: View) => (view === 'qr' ? APP_ROUTES.tablesQr : APP_ROUTES.tables)

export async function tablesMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('tables')
     return { title: m.meta.title }
}

/**
 * /tables — two tabs: **Tables**, the outlet's floor plan (Module 10, guide p.15), and **QR codes**:
 * `manage` (how many tables, from onboarding) + "Print all QR", and every table's QR code with the
 * menu it opens (change one, or many at once). Staff who can't edit tables only see the floor plan.
 */
export async function TablesPage({
     searchParams,
     manage,
}: {
     searchParams: SearchParams
     manage?: ReactNode
}) {
     const { payload, organization, outlet, canEdit, staffMode } = await getTablesContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     const params = await searchParams
     const zone = params.zone
     const view: View = params.view === 'qr' && canEdit && manage ? 'qr' : 'floor'
     const qr = { origin: await getPublicOrigin(), orgSlug: organization.slug }
     const { m, locale } = await getTranslations('tables')
     const [tables, menus, onboarding] = await Promise.all([
          loadOutletTables(payload, outlet.id, qr),
          loadMenuOptions(payload, organization.id, locale),
          // Cached per request (already loaded by the app layout)
          getOnboardingContext(),
     ])
     const data = floorOf(tables, typeof zone === 'string' ? zone : undefined)

     // Printed codes must open a real menu (go-live checklist)
     const printHref = canPrintQr(goLiveRows(onboarding)) ? onboardingRoutes.printQr : null

     return (
          <TranslationsProvider namespaces={['tables']}>
               {canEdit && manage && (
                    <div className="mb-4">
                         <TableTabs
                              label={m.views.label}
                              active={view}
                              tabs={VIEWS.map((v) => ({
                                   id: v,
                                   label: m.views[v],
                                   count:
                                        v === 'floor'
                                             ? localizeDigits(tables.length, locale)
                                             : undefined,
                                   href: viewHref(v),
                              }))}
                         />
                    </div>
               )}

               {view === 'floor' ? (
                    <Card className="gap-0 overflow-hidden rounded-3xl py-0 ring-line">
                         <FloorWorkspace
                              {...data}
                              menus={menus}
                              canEdit={canEdit}
                              base={APP_ROUTES.tables}
                              printHref={printHref}
                         />
                    </Card>
               ) : (
                    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
                         <section aria-labelledby="tables-count">
                              <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
                                   <h2
                                        id="tables-count"
                                        className="text-base font-semibold text-ink"
                                   >
                                        {m.floor.manage}
                                   </h2>
                                   {printHref && (
                                        <Link
                                             href={printHref}
                                             className="inline-flex h-9 items-center gap-2 rounded-[0.625rem] bg-brand-700 px-3.5 text-sm font-semibold text-white hover:bg-brand-800"
                                        >
                                             <Printer aria-hidden className="size-4" />
                                             {m.floor.printAll}
                                        </Link>
                                   )}
                              </div>
                              {manage}
                         </section>
                         <QrBoard
                              tables={tables}
                              zones={data.zones}
                              menus={menus}
                              menusHref={APP_ROUTES.menuMenus}
                         />
                    </div>
               )}
          </TranslationsProvider>
     )
}
