'use client'

import { type ReactNode, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'

import { TablePagination } from './table-pagination'

/** Rows per page to choose from; the choice is kept on this device for every table */
export const PAGE_SIZES = [10, 20, 50, 100] as const
const SIZE_KEY = 'tok-scan:page-size'

/**
 * A table paged in the browser (decided 2026-12-04: every list has pages, guide p.27): the rows
 * come already drawn — by a server or a client component — and only the current page shows, with
 * the usual footer ("Showing 1–20 of 141", rows per page, pages). Back to page 1 when the rows
 * change (a tab, a search, a filter). `foot` (e.g. a totals row) stays under every page. Lists
 * paged on the server (`?page=`) use <TablePagination> with links instead.
 */
export function PagedTable({
     head,
     rows,
     foot,
     empty,
     caption,
     minWidth,
     className,
     tableClassName,
     ariaLabel,
     ariaLabelledBy,
     resetKey,
}: {
     /** The <thead> */
     head: ReactNode
     /** One <tr> each (with its key) */
     rows: ReactNode[]
     /** A <tfoot> shown under every page */
     foot?: ReactNode
     /** A <tr> shown when there are no rows */
     empty?: ReactNode
     caption?: string
     minWidth?: string
     /** The scrolling box around the table */
     className?: string
     tableClassName?: string
     ariaLabel?: string
     ariaLabelledBy?: string
     /** Changes when the list does (a tab, a search): back to page 1. Default: the row count */
     resetKey?: string | number
}) {
     const { m, locale } = useTranslations('common')
     const [stored, setSize] = usePersistedState<number>(SIZE_KEY, 20)
     const size = (PAGE_SIZES as readonly number[]).includes(stored) ? stored : 20
     const [page, setPage] = useState(1)
     const key = resetKey ?? rows.length
     const [seen, setSeen] = useState(key)
     if (seen !== key) {
          setSeen(key)
          setPage(1)
     }
     const totalPages = Math.max(1, Math.ceil(rows.length / size))
     const current = Math.min(page, totalPages)
     const shown = rows.slice((current - 1) * size, current * size)

     return (
          <>
               <div className={cn('overflow-x-auto', className)}>
                    <table
                         aria-label={ariaLabel}
                         aria-labelledby={ariaLabelledBy}
                         className={cn('w-full text-sm', tableClassName)}
                         style={minWidth ? { minWidth } : undefined}
                    >
                         {caption && <caption className="sr-only">{caption}</caption>}
                         {head}
                         <tbody>{rows.length === 0 ? empty : shown}</tbody>
                         {foot}
                    </table>
               </div>
               <TablePagination
                    page={current}
                    totalPages={totalPages}
                    total={rows.length}
                    pageSize={size}
                    onPage={(p) => setPage(Math.min(Math.max(1, p), totalPages))}
                    labels={m.pager}
                    locale={locale}
                    sizes={{
                         options: PAGE_SIZES,
                         label: m.pager.perPage,
                         onSize: (s) => {
                              setSize(s)
                              setPage(1)
                         },
                    }}
               />
          </>
     )
}
