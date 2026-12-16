import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

import { PagedTable } from './paged-table'

export type TableColumn<Row> = {
     id: string
     /** Header text (uppercase small caps, guide p.27) */
     header: ReactNode
     /** Header only for screen readers (e.g. a "⋯" actions column) */
     srOnlyHeader?: boolean
     cell: (row: Row) => ReactNode
     align?: 'left' | 'right' | 'center'
     /** Extra classes for this column's cells, e.g. 'w-10' or 'whitespace-nowrap' */
     className?: string
}

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' } as const

/** Tick boxes for bulk actions: a first column, "select all" in its header. */
export type TableSelection<Row> = {
     selected: ReadonlySet<string | number>
     onChange: (next: Set<string | number>) => void
     /** Accessible name of a row's tick box, e.g. "Select Beef lok lak" */
     rowLabel: (row: Row) => string
     /** Accessible name of the header's tick box */
     allLabel: string
}

function SelectAll({
     checked,
     mixed,
     label,
     onChange,
}: {
     checked: boolean
     mixed: boolean
     label: string
     onChange: () => void
}) {
     return (
          <input
               type="checkbox"
               aria-label={label}
               checked={checked}
               ref={(el) => {
                    if (el) el.indeterminate = mixed
               }}
               onChange={onChange}
               className="size-4 cursor-pointer align-middle accent-brand-700"
          />
     )
}

/** Prepends the tick-box column (selection over every row given, not only the page shown). */
function withSelection<Row>(
     columns: TableColumn<Row>[],
     rows: Row[],
     rowKey: (row: Row) => string | number,
     selection: TableSelection<Row>,
): TableColumn<Row>[] {
     const keys = rows.map(rowKey)
     const ticked = keys.filter((k) => selection.selected.has(k)).length
     const all = keys.length > 0 && ticked === keys.length
     return [
          {
               id: '__select',
               header: (
                    <SelectAll
                         checked={all}
                         mixed={ticked > 0 && !all}
                         label={selection.allLabel}
                         onChange={() => selection.onChange(new Set(all ? [] : keys))}
                    />
               ),
               className: 'w-10',
               cell: (row) => {
                    const key = rowKey(row)
                    return (
                         <input
                              type="checkbox"
                              aria-label={selection.rowLabel(row)}
                              checked={selection.selected.has(key)}
                              onChange={() => {
                                   const next = new Set(selection.selected)
                                   if (next.has(key)) next.delete(key)
                                   else next.add(key)
                                   selection.onChange(next)
                              }}
                              className="size-4 cursor-pointer align-middle accent-brand-700"
                         />
                    )
               },
          },
          ...columns,
     ]
}

/**
 * tok-scan data table (guide p.27 / p.10 / p.12): small uppercase headers, quiet row lines,
 * highlighted selected row, numbers right-aligned. Scrolls sideways on phones. **Pages by
 * default** (20 rows, the reader can pick 10–100 — decided 2026-12-04: every list has pages);
 * `paged={false}` for a list already paged on the server (`?page=` + <TablePagination>).
 *
 *   <TokScanTable
 *        rows={orders}
 *        rowKey={(o) => o.id}
 *        columns={[{ id: 'no', header: 'Order', cell: (o) => o.number }, …]}
 *        empty="No orders yet."
 *        totals={{ no: 'Total', amount: '$1,240.00' }}   // optional: a totals row under each page
 *   />
 */
export function TokScanTable<Row>({
     columns: baseColumns,
     rows,
     rowKey,
     isSelected,
     empty,
     minWidth = '44rem',
     caption,
     paged = true,
     selection,
     totals,
}: {
     columns: TableColumn<Row>[]
     rows: Row[]
     rowKey: (row: Row) => string | number
     /** Highlights the row whose detail panel is open */
     isSelected?: (row: Row) => boolean
     /** Shown when there are no rows */
     empty: ReactNode
     /** Below this width the table scrolls sideways instead of squeezing */
     minWidth?: string
     /** Accessible name of the table */
     caption?: string
     /** false: no pages here (the page pages the list on the server) */
     paged?: boolean
     /** Tick boxes for bulk actions */
     selection?: TableSelection<Row>
     /**
      * A totals row under the table (under every page), by column id — e.g. the sum of the rows
      * shown after tabs, search and filters. Columns without a value stay empty.
      */
     totals?: Partial<Record<string, ReactNode>>
}) {
     const columns = selection ? withSelection(baseColumns, rows, rowKey, selection) : baseColumns
     const head = (
          <thead>
               <tr className="border-y border-line bg-paper/60 text-[0.6875rem] font-semibold tracking-[0.08em] text-ink-3 uppercase">
                    {columns.map((col, i) => (
                         <th
                              key={col.id}
                              scope="col"
                              className={cn(
                                   'py-2.5',
                                   i === 0 ? 'px-4' : 'px-3',
                                   ALIGN[col.align ?? 'left'],
                                   col.className,
                              )}
                         >
                              {col.srOnlyHeader ? (
                                   <span className="sr-only">{col.header}</span>
                              ) : (
                                   col.header
                              )}
                         </th>
                    ))}
               </tr>
          </thead>
     )
     const emptyRow = (
          <tr>
               <td colSpan={columns.length} className="px-4 py-10 text-center text-ink-3">
                    {empty}
               </td>
          </tr>
     )
     const body = rows.map((row) => {
          const selected =
               (isSelected?.(row) ?? false) || (selection?.selected.has(rowKey(row)) ?? false)
          return (
               <tr
                    key={rowKey(row)}
                    aria-selected={isSelected || selection ? selected : undefined}
                    className={cn(
                         'border-b border-line last:border-0',
                         selected ? 'bg-brand-50/60' : 'hover:bg-paper/60',
                    )}
               >
                    {columns.map((col, i) => (
                         <td
                              key={col.id}
                              className={cn(
                                   'py-2.5',
                                   i === 0 ? 'px-4' : 'px-3',
                                   ALIGN[col.align ?? 'left'],
                                   col.align === 'right' && 'tabular',
                                   col.className,
                              )}
                         >
                              {col.cell(row)}
                         </td>
                    ))}
               </tr>
          )
     })

     const foot = totals && rows.length > 0 && (
          <tfoot data-testid="table-totals">
               <tr className="border-t-2 border-line bg-paper/60 font-semibold text-ink">
                    {columns.map((col, i) => (
                         <td
                              key={col.id}
                              className={cn(
                                   'py-2.5',
                                   i === 0 ? 'px-4' : 'px-3',
                                   ALIGN[col.align ?? 'left'],
                                   col.align === 'right' && 'tabular',
                                   col.className,
                              )}
                         >
                              {totals[col.id]}
                         </td>
                    ))}
               </tr>
          </tfoot>
     )

     if (paged) {
          return (
               <PagedTable
                    head={head}
                    rows={body}
                    foot={foot || undefined}
                    empty={emptyRow}
                    caption={caption}
                    minWidth={minWidth}
                    resetKey={rows.map(rowKey).join(',')}
               />
          )
     }
     return (
          <div className="relative overflow-x-auto">
               <table className="w-full text-sm" style={{ minWidth }}>
                    {caption && <caption className="sr-only">{caption}</caption>}
                    {head}
                    <tbody>{rows.length === 0 ? emptyRow : body}</tbody>
                    {foot}
               </table>
          </div>
     )
}

/** The white rounded card that holds tabs, search, table and pagination. */
export function TableCard({ children, className }: { children: ReactNode; className?: string }) {
     return (
          <section
               className={cn(
                    'min-w-0 overflow-hidden rounded-2xl border border-line bg-white',
                    className,
               )}
          >
               {children}
          </section>
     )
}
