import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

/** Page numbers to show: first, last, and the pages around the current one. */
export function visiblePages(page: number, totalPages: number): number[] {
     return Array.from({ length: totalPages }, (_, i) => i + 1).filter(
          (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1,
     )
}

/**
 * Footer under a table (guide p.27): "Showing 1–10 of 141", rows per page (optional) and the page
 * buttons — always there, so the reader sees where the list ends even on one page. Pages and
 * sizes are links (`hrefFor`, `sizes.hrefFor`), so they work with server-rendered lists.
 */
export function TablePagination({
     page,
     totalPages,
     total,
     pageSize,
     hrefFor,
     labels,
     locale,
     sizes,
}: {
     page: number
     totalPages: number
     total: number
     pageSize: number
     hrefFor: (page: number) => string
     /** showing: "Showing {from}–{to} of {total}"; pages: the page buttons' name ("Pages") */
     labels: { showing: string; previous: string; next: string; pages: string }
     locale: Locale
     /** Rows per page to choose from, e.g. [10, 25, 50, 100] */
     sizes?: { options: readonly number[]; label: string; hrefFor: (size: number) => string }
}) {
     const n = (value: number) => localizeDigits(value, locale)
     // An empty list still has its one (empty) page
     const pages = Math.max(1, totalPages)
     const from = total ? (page - 1) * pageSize + 1 : 0
     const to = Math.min(page * pageSize, total)

     return (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-ink-3">
               <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span>
                         {interpolate(labels.showing, {
                              from: n(from),
                              to: n(to),
                              total: n(total),
                         })}
                    </span>
                    {sizes && (
                         <nav aria-label={sizes.label} className="flex items-center gap-1">
                              <span aria-hidden>{sizes.label}</span>
                              {sizes.options.map((size) => (
                                   <Link
                                        key={size}
                                        href={sizes.hrefFor(size)}
                                        aria-current={size === pageSize ? 'true' : undefined}
                                        className={cn(
                                             'tabular rounded-md px-1.5 py-0.5 font-semibold',
                                             size === pageSize
                                                  ? 'bg-paper text-ink'
                                                  : 'text-ink-3 hover:text-ink',
                                        )}
                                   >
                                        {n(size)}
                                   </Link>
                              ))}
                         </nav>
                    )}
               </div>
               <nav aria-label={labels.pages} className="flex items-center gap-1">
                    <PageLink href={hrefFor(page - 1)} disabled={page <= 1} label={labels.previous}>
                         <ChevronLeft aria-hidden className="size-4" />
                    </PageLink>
                    {visiblePages(page, pages).map((p) => (
                         <PageLink key={p} href={hrefFor(p)} active={p === page} label={String(p)}>
                              {n(p)}
                         </PageLink>
                    ))}
                    <PageLink href={hrefFor(page + 1)} disabled={page >= pages} label={labels.next}>
                         <ChevronRight aria-hidden className="size-4" />
                    </PageLink>
               </nav>
          </footer>
     )
}

function PageLink({
     href,
     label,
     active,
     disabled,
     children,
}: {
     href: string
     label: string
     active?: boolean
     disabled?: boolean
     children: ReactNode
}) {
     const box =
          'tabular flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-semibold'
     if (disabled) {
          return (
               <span aria-disabled="true" className={cn(box, 'border-line text-ink-3/50')}>
                    {children}
               </span>
          )
     }
     return (
          <Link
               href={href}
               aria-label={label}
               aria-current={active ? 'page' : undefined}
               className={cn(
                    box,
                    active
                         ? 'border-brand-700 bg-brand-700 text-white'
                         : 'border-line text-ink-2 hover:bg-paper',
               )}
          >
               {children}
          </Link>
     )
}
