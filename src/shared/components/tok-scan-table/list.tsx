import type { ComponentProps, ReactNode } from 'react'

import { TableCard } from './table'
import { TablePagination } from './table-pagination'
import { TableSearch } from './table-search'
import { type TableTab, TableTabs } from './table-tabs'

/**
 * THE list page block: status tabs + search + extra filters + the table + pages, in one card.
 * Every list (categories, products, orders, invoices, staff…) uses it, so each one gets search
 * and status filters the same way. Filters live in the URL (GET form + links): shareable, and the
 * server does the filtering. Leave out what a list doesn't need.
 *
 *   <TokScanList
 *        tabs={{ label: 'Status', active: query.tab, items: [{ id, label, count, href }] }}
 *        search={{ action: base, placeholder: 'Search categories', defaultValue: query.q,
 *                  keep: { tab: query.tab === 'all' ? undefined : query.tab } }}
 *        filters={<Select compact name="category">…</Select>}       ← optional, next to search
 *        pagination={{ page, totalPages, total, pageSize, hrefFor, labels, locale }}
 *   >
 *        <TokScanTable rows={rows} rowKey={(r) => r.id} columns={columns} empty="No match" />
 *   </TokScanList>
 *
 * URL helpers: `parseListQuery` / `listHref` (@/shared/lib/list-query).
 */
export function TokScanList({
     tabs,
     search,
     filters,
     pagination,
     className,
     children,
}: {
     /** Status tabs with counts */
     tabs?: { label: string; active: string; items: TableTab[]; soonLabel?: string }
     /** The search box (a GET form to `action`; `keep` carries the other filters along) */
     search?: ComponentProps<typeof TableSearch>
     /** More filters / buttons on the search row (category select, CSV…) */
     filters?: ReactNode
     /** Pages under the table */
     pagination?: ComponentProps<typeof TablePagination>
     className?: string
     /** The table (TokScanTable, or a list's own table built on it) */
     children: ReactNode
}) {
     return (
          <TableCard className={className}>
               {tabs && (
                    <TableTabs
                         label={tabs.label}
                         active={tabs.active}
                         tabs={tabs.items}
                         soonLabel={tabs.soonLabel}
                    />
               )}
               {search ? (
                    <TableSearch {...search}>
                         {search.children}
                         {filters}
                    </TableSearch>
               ) : (
                    filters && (
                         <div className="flex flex-wrap items-center gap-2 p-3">{filters}</div>
                    )
               )}
               {children}
               {pagination && <TablePagination {...pagination} />}
          </TableCard>
     )
}
