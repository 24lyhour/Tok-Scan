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
     'pos',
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
     pos: APP_ROUTES.settingsPos,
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
     pos: Printer,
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
