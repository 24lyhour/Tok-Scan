import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { importHeadings, readTable, templateWorkbook } = await import('./file')
const { readImportRows } = await import('./rows')

const asFile = (bytes: Buffer | string, name: string) =>
     new File([new Uint8Array(Buffer.from(bytes))], name)

describe('Import from Excel: the template, read back', () => {
     it('reads the Khmer template: headings found, no dish (the example is on its own sheet)', async () => {
          const bytes = await templateWorkbook('km')
          const { dishes, problems, found } = readImportRows(
               await readTable(asFile(bytes, 'tok-scan-menu-template.xlsx'), 'xlsx'),
               await importHeadings(),
          )
          expect(found).toBe(true)
          expect(problems).toEqual([])
          expect(dishes).toEqual([])
     })

     it('keeps the example dish on the Example sheet, readable with the same headings', async () => {
          const ExcelJS = (await import('exceljs')).default
          const book = new ExcelJS.Workbook()
          await book.xlsx.load(new Uint8Array(await templateWorkbook('km')).buffer)
          expect(book.worksheets.map((w) => w.name)).toEqual(['ម៉ឺនុយ', 'ឧទាហរណ៍'])
          const example = book.worksheets[1]!
          const table = example
               .getSheetValues()
               .slice(1)
               .map((r) =>
                    (Array.isArray(r) ? r.slice(1) : []).map((v) => (v == null ? '' : String(v))),
               )
          const { dishes } = readImportRows(table, await importHeadings())
          expect(dishes).toHaveLength(1)
          expect(dishes[0]).toMatchObject({
               category: 'ម្ហូបខ្មែរ',
               name: { en: 'Fish Amok', km: 'អាម៉ុកត្រី', zh: '鱼肉阿莫克' },
               price: 6.5,
               prepMinutes: 15,
          })
     })

     it('reads a CSV saved with English headings', async () => {
          const csv = 'Category,Name (English),Price (USD)\nDrinks,"Iced coffee, sweet",1.5\n'
          const { dishes } = readImportRows(
               await readTable(asFile(csv, 'menu.csv'), 'csv'),
               await importHeadings(),
          )
          expect(dishes.map((d) => [d.category, d.name.en, d.price])).toEqual([
               ['Drinks', 'Iced coffee, sweet', 1.5],
          ])
     })
})
