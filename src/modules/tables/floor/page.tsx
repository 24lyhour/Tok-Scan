import type { Metadata } from 'next'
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
import { Card } from '@/shared/components/ui/card'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { getTablesContext } from '../server/context'
import { FloorWorkspace } from './components/floor-workspace'
import { loadFloor } from './data'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function tablesMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('tables')
     return { title: m.meta.title }
}

/**
 * /tables — the outlet's floor plan (Module 10, guide p.15), and under it `manage`: the form
 * that sets how many tables there are (from onboarding).
 */
export async function TablesPage({
     searchParams,
     manage,
}: {
     searchParams: SearchParams
     manage?: ReactNode
}) {
     const { payload, organization, outlet, canEdit } = await getTablesContext()
     const zone = (await searchParams).zone
     const qr = { origin: await getPublicOrigin(), orgSlug: organization.slug }
     const [data, onboarding, { m }] = await Promise.all([
          loadFloor(payload, outlet.id, qr, typeof zone === 'string' ? zone : undefined),
          // Cached per request (already loaded by the app layout)
          getOnboardingContext(),
          getTranslations('tables'),
     ])

     return (
          <TranslationsProvider namespaces={['tables']}>
               <Card className="gap-0 overflow-hidden rounded-3xl py-0 ring-line">
                    <FloorWorkspace
                         {...data}
                         canEdit={canEdit}
                         base={APP_ROUTES.tables}
                         // Printed codes must open a real menu (go-live checklist)
                         printHref={
                              canPrintQr(goLiveRows(onboarding)) ? onboardingRoutes.printQr : null
                         }
                    />
               </Card>
               {manage && canEdit && (
                    <section aria-labelledby="tables-manage" className="mt-8">
                         <h2
                              id="tables-manage"
                              className="mb-3 text-center text-base font-semibold text-ink"
                         >
                              {m.floor.manage}
                         </h2>
                         {manage}
                    </section>
               )}
          </TranslationsProvider>
     )
}
