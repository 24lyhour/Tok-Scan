import Link from 'next/link'

import { cn } from '@/shared/lib/utils'

/**
 * A small two-or-more-way switch made of links (filters live in the URL): "This outlet · All
 * outlets", "Today · 7 days"… The current one is raised.
 */
export function SegmentedLinks({
     label,
     items,
     testId,
}: {
     /** Accessible name of the switch */
     label: string
     items: { href: string; label: string; active: boolean }[]
     testId?: string
}) {
     return (
          <nav
               aria-label={label}
               data-testid={testId}
               className="inline-flex gap-1 rounded-xl bg-paper p-1"
          >
               {items.map((item) => (
                    <Link
                         key={item.href}
                         href={item.href}
                         aria-current={item.active || undefined}
                         className={cn(
                              'rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors duration-120',
                              item.active
                                   ? 'bg-white text-ink shadow-sm'
                                   : 'text-ink-3 hover:text-ink',
                         )}
                    >
                         {item.label}
                    </Link>
               ))}
          </nav>
     )
}
