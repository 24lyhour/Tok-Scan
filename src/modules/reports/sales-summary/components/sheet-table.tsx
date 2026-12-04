import type { ReactNode } from 'react'

import { PagedTable } from '@/shared/components/tok-scan-table'
import { formatMoney } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import type { Cell, ColumnKind, Row, Sheet } from '../../logic/export-sheets'

const show = (cell: Cell, kind: ColumnKind) => {
     if (cell === null || cell === '') return ''
     if (typeof cell === 'string') return cell
     return kind === 'money'
          ? formatMoney(cell, 'USD', { cents: true })
          : cell.toLocaleString('en-US')
}

/**
 * One sheet of the Sales summary as a table — the page and the export preview show exactly the rows
 * that go into the Excel file. Day totals are shaded, the grand total bold with a double line.
 * Scrolls sideways on small screens. On the page it has pages (the grand total under every page);
 * the preview shows the first rows.
 */
export function SheetTable({
     sheet,
     label,
     maxRows,
     rowAction,
     rowActionLabel,
}: {
     sheet: Sheet
     /** Accessible name (defaults to the sheet's name) */
     label?: string
     /** Show only the first rows (the preview) */
     maxRows?: number
     /** A button at the end of a row (by its index in the sheet; not on total rows) */
     rowAction?: (index: number) => ReactNode
     /** The actions column's name, for screen readers */
     rowActionLabel?: string
}) {
     const head = (
          <thead className="bg-brand-50 text-xs text-brand-900">
               <tr>
                    {sheet.columns.map((c, i) => (
                         <th
                              key={i}
                              scope="col"
                              className={cn(
                                   'px-3 py-2 font-semibold whitespace-nowrap',
                                   c.kind === 'text' ? 'text-left' : 'text-right',
                              )}
                         >
                              {c.header}
                         </th>
                    ))}
                    {rowAction && (
                         <th scope="col" className="px-3 py-2">
                              <span className="sr-only">{rowActionLabel}</span>
                         </th>
                    )}
               </tr>
          </thead>
     )
     const line = (row: Row, r: number) => (
          <tr
               key={r}
               data-style={row.style}
               className={cn(
                    'border-t border-line',
                    row.style === 'subtotal' && 'bg-paper font-semibold text-ink',
                    row.style === 'total' &&
                         'border-t-4 border-double border-ink font-bold text-ink',
                    !row.style && 'text-ink-2',
               )}
          >
               {row.cells.map((cell, i) => {
                    const kind = sheet.columns[i]?.kind ?? 'text'
                    return (
                         <td
                              key={i}
                              className={cn(
                                   'px-3 py-2 whitespace-nowrap',
                                   kind === 'text' ? 'text-left' : 'tabular text-right',
                              )}
                         >
                              {show(cell, kind)}
                         </td>
                    )
               })}
               {rowAction && (
                    <td className="px-3 py-1.5 text-right whitespace-nowrap">
                         {row.style ? null : rowAction(r)}
                    </td>
               )}
          </tr>
     )

     // The page: pages of rows, the grand total under every page
     if (maxRows === undefined) {
          const last = sheet.rows.at(-1)
          const total = last?.style === 'total' ? last : null
          const body = total ? sheet.rows.slice(0, -1) : sheet.rows
          return (
               <div className="overflow-hidden rounded-xl border border-line">
                    <PagedTable
                         ariaLabel={label ?? sheet.name}
                         head={head}
                         rows={body.map(line)}
                         foot={total && <tfoot>{line(total, body.length)}</tfoot>}
                    />
               </div>
          )
     }
     // The export preview: the first rows only
     return (
          <div className="overflow-x-auto rounded-xl border border-line">
               <table aria-label={label ?? sheet.name} className="w-full text-sm">
                    {head}
                    <tbody>{sheet.rows.slice(0, maxRows).map(line)}</tbody>
               </table>
          </div>
     )
}
