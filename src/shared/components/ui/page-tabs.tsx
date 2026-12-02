import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'

import { cn } from '@/shared/lib/utils'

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
 * address. Stays at the top while the page scrolls; scrolls sideways on phones.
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
                                             'tabular rounded-full px-1.5 text-[0.6875rem] font-semibold',
                                             current
                                                  ? 'bg-brand-50 text-brand-700'
                                                  : 'bg-paper text-ink-3',
                                        )}
                                   >
                                        {count}
                                   </span>
                              )}
                         </Link>
                    )
               })}
          </nav>
     )
}
