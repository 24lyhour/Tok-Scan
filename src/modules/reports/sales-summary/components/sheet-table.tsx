import type { Cell, ColumnKind, Sheet } from '../../logic/export-sheets'
import { formatMoney } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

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
 * Scrolls sideways on small screens.
 */
export function SheetTable({
     sheet,
     label,
     maxRows,
}: {
     sheet: Sheet
     /** Accessible name (defaults to the sheet's name) */
     label?: string
     /** Show only the first rows (the preview) */
     maxRows?: number
}) {
     const rows = maxRows === undefined ? sheet.rows : sheet.rows.slice(0, maxRows)
     return (
          <div className="overflow-x-auto rounded-xl border border-line">
               <table aria-label={label ?? sheet.name} className="w-full text-sm">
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
                         </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                         {rows.map((row, r) => (
                              <tr
                                   key={r}
                                   data-style={row.style}
                                   className={cn(
                                        row.style === 'subtotal' &&
                                             'bg-paper font-semibold text-ink',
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
                                                       kind === 'text'
                                                            ? 'text-left'
                                                            : 'tabular text-right',
                                                  )}
                                             >
                                                  {show(cell, kind)}
                                             </td>
                                        )
                                   })}
                              </tr>
                         ))}
                    </tbody>
               </table>
          </div>
     )
}
