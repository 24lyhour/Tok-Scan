import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'

import { cn } from '@/shared/lib/utils'

import { ScrollCurrentTab } from './scroll-current-tab'

export type PageTab = {
     id: string
     label: string
     href: string
     icon?: LucideIcon
     /** Small count pill, already formatted (e.g. Khmer digits) */
     count?: string
}

/**
 * The sections of one page, as links with an underline under the current one (Sales Reports:
 * Summary · Transactions · …; Settings: Profile · Guest menu · …). Each section has its own
 * address. Stays at the top while the page scrolls; scrolls sideways on phones, with the current
 * section brought into view.
 *
 *   <PageTabs label="Report" active="summary" tabs={[{ id, label, href, icon }]} />
 */
export function PageTabs({
     label,
     tabs,
     active,
     className,
}: {
     /** Accessible name of the tab bar */
     label: string
     tabs: readonly PageTab[]
     /** id of the current section */
     active: string
     className?: string
}) {
     return (
          <nav
               aria-label={label}
               className={cn(
                    // Stays at the top while the page scrolls (under the phone header, 3.5 rem)
                    'sticky top-14 z-30 flex max-w-full gap-1 overflow-x-auto border-b border-line bg-paper pt-1 lg:top-0',
                    className,
               )}
          >
               {tabs.map(({ id, label: text, href, icon: Icon, count }) => {
                    const current = id === active
                    return (
                         <Link
                              key={id}
                              href={href}
                              aria-current={current ? 'page' : undefined}
                              className={cn(
                                   '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm whitespace-nowrap transition-colors',
                                   current
                                        ? 'border-brand-700 font-semibold text-brand-700'
                                        : 'border-transparent font-medium text-ink-3 hover:border-line hover:text-ink',
                              )}
                         >
                              {Icon && <Icon aria-hidden className="size-4" />}
                              {text}
                              {count !== undefined && (
                                   <span
                                        className={cn(
                                             'tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs leading-none font-bold',
                                             current
                                                  ? 'bg-brand-700 text-white'
                                                  : 'bg-brand-50 text-brand-700',
                                        )}
                                   >
                                        {count}
                                   </span>
                              )}
                         </Link>
                    )
               })}
               <ScrollCurrentTab />
          </nav>
     )
}
