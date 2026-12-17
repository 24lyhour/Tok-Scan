import {
     Bell,
     BookOpen,
     ChefHat,
     Clock,
     CreditCard,
     Percent,
     Printer,
     Sparkles,
     Store,
     WifiOff,
     type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { getTranslations } from '@/i18n/server'
import { PageTabs } from '@/shared/components/ui/page-tabs'
import { APP_ROUTES } from '@/shared/config/app-routes'

const TABS = [
     'billing',
     'profile',
     'menu',
     'service',
     'printer',
     'offline',
     'shifts',
     'payments',
     'rates',
     'notifications',
] as const
export type SettingsTab = (typeof TABS)[number]

const HREF: Record<SettingsTab, string> = {
     profile: APP_ROUTES.settingsProfile,
     menu: APP_ROUTES.settingsMenu,
     service: APP_ROUTES.settingsService,
     printer: APP_ROUTES.settingsPrinter,
     offline: APP_ROUTES.settingsOffline,
     shifts: APP_ROUTES.settingsShifts,
     payments: APP_ROUTES.settingsPayments,
     rates: APP_ROUTES.settingsRates,
     billing: APP_ROUTES.settingsBilling,
     notifications: APP_ROUTES.settingsNotifications,
}
const ICON: Record<SettingsTab, LucideIcon> = {
     profile: Store,
     menu: BookOpen,
     service: ChefHat,
     printer: Printer,
     offline: WifiOff,
     shifts: Clock,
     payments: CreditCard,
     rates: Percent,
     billing: Sparkles,
     notifications: Bell,
}

/** Top of every Settings page: the section tabs, the page title and subtitle, an optional action. */
export async function SettingsHeader({
     active,
     title,
     subtitle,
     action,
}: {
     active: SettingsTab
     title: string
     subtitle: string
     action?: ReactNode
}) {
     const { m } = await getTranslations('settings')
     // A fragment: the tabs sit right in the page, so they stay at the top for the whole page
     return (
          <>
               <PageTabs
                    label={m.nav}
                    active={active}
                    tabs={TABS.map((tab) => ({
                         id: tab,
                         label: m.tabs[tab],
                         href: HREF[tab],
                         icon: ICON[tab],
                    }))}
               />
               <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                         <h2 className="text-lg font-bold text-ink">{title}</h2>
                         <p className="mt-1 max-w-xl text-sm text-ink-3">{subtitle}</p>
                    </div>
                    {action}
               </div>
          </>
     )
}
