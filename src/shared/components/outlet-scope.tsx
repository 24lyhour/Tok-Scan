import Link from 'next/link'

import { cn } from '@/shared/lib/utils'

/**
 * "This outlet · All outlets" (Available in, decided 2026-12-13): a list shows the outlet the owner
 * works in, or every outlet's items to tick them for this one. Only with 2 or more outlets.
 */
export function OutletScope({
     outlets,
     everywhere,
     hereHref,
     allHref,
     labels,
}: {
     /** How many outlets the restaurant has */
     outlets: number
     everywhere: boolean
     hereHref: string
     allHref: string
     labels: { label: string; here: string; all: string }
}) {
     if (outlets < 2) return null
     const tab = (active: boolean) =>
          cn(
               'rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors duration-120',
               active ? 'bg-white text-ink shadow-sm' : 'text-ink-3 hover:text-ink',
          )
     return (
          <nav
               aria-label={labels.label}
               data-testid="outlet-scope"
               className="inline-flex gap-1 rounded-xl bg-paper p-1"
          >
               <Link
                    href={hereHref}
                    aria-current={!everywhere || undefined}
                    className={tab(!everywhere)}
               >
                    {labels.here}
               </Link>
               <Link
                    href={allHref}
                    aria-current={everywhere || undefined}
                    className={tab(everywhere)}
               >
                    {labels.all}
               </Link>
          </nav>
     )
}
