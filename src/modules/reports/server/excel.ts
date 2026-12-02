import 'server-only'

import ExcelJS from 'exceljs'

import { COLORS, type ColorToken } from '@/shared/config/colors'

import type { Sheet } from '../logic/export-sheets'

/** ExcelJS colours are ARGB without "#" */
const argb = (token: ColorToken) => `FF${COLORS[token].slice(1).toUpperCase()}`
const fill = (token: ColorToken): ExcelJS.Fill => ({
     type: 'pattern',
     pattern: 'solid',
     fgColor: { argb: argb(token) },
})

const FORMAT = { money: '#,##0.00', int: '#,##0', text: '@' } as const

/**
 * The export as an .xlsx file: one worksheet per sheet, each opening with the report's heading
 * (restaurant, branch, business days, VAT TIN, generated …), then the table — bold header with a
 * filter, frozen while scrolling; money with 2 decimals; day totals shaded, the grand total bold.
 */
export async function writeWorkbook({
     title,
     heading,
     sheets,
     creator,
}: {
     title: string
     /** Lines under the title, e.g. "Main · Business days 2026-12-01 – 2026-12-02" */
     heading: string[]
     sheets: Sheet[]
     creator: string
}): Promise<Buffer> {
     const book = new ExcelJS.Workbook()
     book.creator = creator
     book.title = title
     book.created = new Date()

     for (const sheet of sheets) {
          // Excel: sheet names ≤ 31 characters, none of : \ / ? * [ ]
          const ws = book.addWorksheet(sheet.name.replace(/[:\\/?*[\]]/g, ' ').slice(0, 31))
          ws.addRow([title]).font = { bold: true, size: 14, color: { argb: argb('brand-700') } }
          for (const line of heading) ws.addRow([line]).font = { color: { argb: argb('ink-2') } }
          ws.addRow([])

          const header = ws.addRow(sheet.columns.map((c) => c.header))
          header.font = { bold: true, color: { argb: argb('brand-900') } }
          header.eachCell((cell) => {
               cell.fill = fill('brand-50')
               cell.border = { bottom: { style: 'thin', color: { argb: argb('brand-300') } } }
          })
          ws.views = [{ state: 'frozen', ySplit: header.number }]
          ws.autoFilter = {
               from: { row: header.number, column: 1 },
               to: { row: header.number, column: sheet.columns.length },
          }

          for (const row of sheet.rows) {
               const added = ws.addRow(row.cells.map((cell) => cell ?? null))
               if (row.style) {
                    added.font = { bold: true }
                    added.eachCell({ includeEmpty: true }, (cell) => {
                         if (row.style === 'subtotal') cell.fill = fill('paper')
                         else
                              cell.border = {
                                   top: { style: 'double', color: { argb: argb('ink') } },
                              }
                    })
               }
          }

          sheet.columns.forEach((column, i) => {
               const col = ws.getColumn(i + 1)
               col.numFmt = FORMAT[column.kind]
               if (column.kind !== 'text') col.alignment = { horizontal: 'right' }
               // Wide enough for the longest value (the heading lines don't count)
               const longest = Math.max(
                    column.header.length,
                    ...sheet.rows.map((r) => String(r.cells[i] ?? '').length),
               )
               col.width = Math.min(48, Math.max(10, longest + 2))
          })
     }

     return Buffer.from(await book.xlsx.writeBuffer())
}
