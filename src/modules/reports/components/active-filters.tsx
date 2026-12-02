import { X } from 'lucide-react'
import Link from 'next/link'

import type { ReportsContent } from '@/i18n/messages'
import { interpolate } from '@/shared/i18n/format'

import type { SummaryFilters } from '../logic/summary-filters'

/** One filter in use: "Shift: Morning" and the address without it */
export type FilterChip = { label: string; value: string; href: string }

/** A report-wide filter (days, branch, shift): what removing it changes */
export type ReportChip = { label: string; value: string; change: Partial<SummaryFilters> }

/**
 * The filters in use, always in view on every Sales Reports tab: a chip per filter (× removes just
 * that one) and "Clear all" — or, with none, a line saying the list shows everything.
 */
export function ActiveFilters({
     chips,
     clearHref,
     copy,
}: {
     chips: FilterChip[]
     clearHref: string
     copy: ReportsContent['sales']['transactions']
}) {
     if (chips.length === 0) return <p className="text-xs text-ink-3">{copy.noFilters}</p>
     return (
          <div
               role="group"
               aria-label={copy.activeFilters}
               className="flex flex-wrap items-center gap-2"
          >
               <span className="text-xs font-semibold text-ink-2">{copy.activeFilters}</span>
               {chips.map((chip) => (
                    <Link
                         key={chip.label}
                         href={chip.href}
                         aria-label={interpolate(copy.removeFilter, {
                              filter: `${chip.label}: ${chip.value}`,
                         })}
                         className="group inline-flex h-7 items-center gap-1.5 rounded-full border border-brand-300 bg-brand-50 pr-1.5 pl-3 text-xs text-ink hover:border-brand-500"
                    >
                         <span className="text-ink-3">{chip.label}:</span>
                         <span className="font-semibold">{chip.value}</span>
                         <X
                              aria-hidden
                              className="size-4 rounded-full p-0.5 text-ink-3 group-hover:bg-white group-hover:text-ink"
                         />
                    </Link>
               ))}
               <Link
                    href={clearHref}
                    className="text-xs font-semibold text-brand-700 hover:underline"
               >
                    {copy.clear}
               </Link>
          </div>
     )
}
