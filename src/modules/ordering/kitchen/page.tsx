import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { autoPrintsKitchen, kitchenPrintItems } from '../logic/kitchen'
import { KitchenAutoPrint } from './components/kitchen-auto-print'
import { KitchenBoard } from './components/kitchen-board'
import { loadKitchen } from './data'

export async function kitchenMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('ordering')
     return { title: m.kitchen.metaTitle, robots: { index: false } }
}

/**
 * /kitchen — the kitchen display (Module 6, guide p.13): full screen, no sidebar, for a tablet on
 * the kitchen wall. The owner, or a staff member who may work orders (guide p.17), on this
 * branch. Oldest ticket first (the kitchen cooks in order). Re-reads every 5 seconds.
 */
export async function KitchenPage() {
     const { payload, user, organization, outlet, can, staffMode, member } = await getOrgContext()
     // A staff device with nobody signed in → the PIN pad; no right to work orders → their home
     if (staffMode && !member) redirect(APP_ROUTES.staffSignIn)
     if (!can.useKitchen) redirect(staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)

     const { m, locale } = await getTranslations('ordering')
     const { tickets, syncedAt } = await loadKitchen(
          { payload, user, organization, outlet },
          locale,
     )

     return (
          <TranslationsProvider namespaces={['ordering']}>
               <LiveRefresh seconds={5} />
               {/* Settings → Printer: a paper ticket for each new order (on a device that prints) */}
               <KitchenAutoPrint
                    tickets={kitchenPrintItems(tickets)}
                    on={autoPrintsKitchen(outlet)}
               />
               <KitchenBoard
                    tickets={tickets}
                    syncedAt={syncedAt}
                    organization={organization.name}
                    branch={outlet.name}
                    back={
                         staffMode
                              ? { href: APP_ROUTES.myShift, label: m.kitchen.back.myShift }
                              : { href: APP_ROUTES.orders, label: m.kitchen.back.orders }
                    }
               />
          </TranslationsProvider>
     )
}
