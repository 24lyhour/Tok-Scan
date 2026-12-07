import 'server-only'

import ExcelJS from 'exceljs'

import type { Locale } from '@/shared/i18n/locales'
import { getTranslations } from '@/i18n/server'

import { IMPORT_COLUMNS, type ImportColumn, parseCsv } from './rows'

/** The file kinds the import reads */
export type ImportFileKind = 'xlsx' | 'csv'

/** .xlsx or .csv, by name (browsers don't always send a type for CSV) */
export function importFileKind(file: File): ImportFileKind | null {
     const name = file.name.toLowerCase()
     if (name.endsWith('.xlsx')) return 'xlsx'
     if (name.endsWith('.csv')) return 'csv'
     return null
}

/** A cell as text: numbers as typed, rich text and formulas by their value, dates as YYYY-MM-DD */
function cellText(value: ExcelJS.CellValue): string {
     if (value == null) return ''
     if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          return String(value)
     }
     if (value instanceof Date) return value.toISOString().slice(0, 10)
     if ('richText' in value) return value.richText.map((r) => r.text).join('')
     if ('result' in value) return cellText((value.result ?? null) as ExcelJS.CellValue)
     if ('text' in value) return String(value.text)
     return ''
}

/** The file as rows of text: the first worksheet of an .xlsx, or the CSV */
export async function readTable(file: File, kind: ImportFileKind): Promise<string[][]> {
     const bytes = await file.arrayBuffer()
     if (kind === 'csv') return parseCsv(new TextDecoder('utf-8').decode(bytes))
     const book = new ExcelJS.Workbook()
     await book.xlsx.load(bytes)
     const sheet = book.worksheets[0]
     if (!sheet) return []
     const rows: string[][] = []
     sheet.eachRow({ includeEmpty: true }, (row) => {
          const cells: string[] = []
          for (let c = 1; c <= sheet.columnCount; c++) cells.push(cellText(row.getCell(c).value))
          rows.push(cells)
     })
     return rows
}

/** Every column's heading in the three languages: a file can be filled in any of them */
export async function importHeadings(): Promise<Record<ImportColumn, string[]>> {
     const all = await Promise.all(
          (['en', 'km', 'zh'] as const).map((l) => getTranslations('catalog', l)),
     )
     return Object.fromEntries(
          IMPORT_COLUMNS.map((id) => [id, all.map(({ m }) => m.import.columns[id])]),
     ) as Record<ImportColumn, string[]>
}

/**
 * The template: a "Menu" sheet with the headings in the reader's language (frozen, bold) — the one
 * that is read — and an "Example" sheet with the same headings and one filled-in dish, to copy from
 * (decided 2026-12-07: never on the Menu sheet, so it is never imported by accident). Category,
 * Name (English) and Price are marked required (*).
 */
export async function templateWorkbook(locale: Locale): Promise<Buffer> {
     const { m } = await getTranslations('catalog', locale)
     const copy = m.import
     const book = new ExcelJS.Workbook()
     book.creator = 'tok-scan'
     const required: ImportColumn[] = ['category', 'nameEn', 'price']
     const sheetOf = (name: string) => {
          const sheet = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] })
          sheet.columns = IMPORT_COLUMNS.map((id) => ({
               header: copy.columns[id],
               key: id,
               width: id.startsWith('description')
                    ? 40
                    : id === 'price' || id === 'prepMinutes'
                      ? 14
                      : 24,
          }))
          const heading = sheet.getRow(1)
          heading.font = { bold: true }
          IMPORT_COLUMNS.forEach((id, i) => {
               if (required.includes(id)) heading.getCell(i + 1).note = '*'
          })
          sheet.getColumn('price').numFmt = '0.00'
          return sheet
     }
     sheetOf(copy.sheet)
     sheetOf(copy.exampleSheet).addRow({ ...copy.example, price: 6.5, prepMinutes: 15 })
     return Buffer.from(await book.xlsx.writeBuffer())
}
