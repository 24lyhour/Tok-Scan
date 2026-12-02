import Link from 'next/link'

import { getTranslations } from '@/i18n/server'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { cn } from '@/shared/lib/utils'

const TABS = ['summary', 'analytics'] as const
const HREF: Record<(typeof TABS)[number], string> = {
     summary: APP_ROUTES.reports,
     analytics: APP_ROUTES.reportsAnalytics,
}

/** Top of the Sales Reports pages: Sales summary (finance) · Analytics (charts) */
export async function ReportsTabs({ active }: { active: (typeof TABS)[number] }) {
     const { m } = await getTranslations('reports')
     return (
          <nav
               aria-label={m.tabs.label}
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
     )
}
