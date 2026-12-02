import Link from 'next/link'
import type { ReactNode } from 'react'

import { getTranslations } from '@/i18n/server'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { cn } from '@/shared/lib/utils'

const TABS = ['profile', 'menu', 'shifts'] as const
export type SettingsTab = (typeof TABS)[number]

const HREF: Record<SettingsTab, string> = {
     profile: APP_ROUTES.settingsProfile,
     menu: APP_ROUTES.settingsMenu,
     shifts: APP_ROUTES.settingsShifts,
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
     return (
          <div className="space-y-5">
               <nav
                    aria-label={m.nav}
                    className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-paper p-1"
               >
                    {TABS.map((tab) => (
                         <Link
                              key={tab}
                              href={HREF[tab]}
                              aria-current={tab === active ? 'page' : undefined}
                              className={cn(
                                   'shrink-0 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap',
                                   tab === active
                                        ? 'bg-white text-ink shadow-sm'
                                        : 'text-ink-3 hover:text-ink',
                              )}
                         >
                              {m.tabs[tab]}
                         </Link>
                    ))}
               </nav>
               <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                         <h2 className="text-lg font-bold text-ink">{title}</h2>
                         <p className="mt-1 max-w-xl text-sm text-ink-3">{subtitle}</p>
                    </div>
                    {action}
               </div>
          </div>
     )
}
