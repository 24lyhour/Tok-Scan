import { describe, expect, it } from 'vitest'

import {
     IMPORT_COLUMNS,
     type ImportColumn,
     parseCsv,
     planImport,
     readImportRows,
     readPrice,
} from './rows'

/** English headings, plus one Khmer heading to show any language works */
const HEADINGS = Object.fromEntries(
     IMPORT_COLUMNS.map((id) => [id, [id === 'nameEn' ? 'Name (English)' : id]]),
) as Record<ImportColumn, string[]>
HEADINGS.price = ['Price (USD)', 'តម្លៃ (USD)']

describe('parseCsv', () => {
     it('reads quoted cells with commas, quotes and line breaks', () => {
          expect(parseCsv('a,"b, c","say ""hi"""\n1,"two\nlines",3\n')).toEqual([
               ['a', 'b, c', 'say "hi"'],
               ['1', 'two\nlines', '3'],
          ])
     })

     it('reads semicolons (Excel in some languages) and a byte-order mark', () => {
          expect(parseCsv('﻿a;b;c\r\n1;2;3')).toEqual([
               ['a', 'b', 'c'],
               ['1', '2', '3'],
          ])
     })
})

describe('readPrice', () => {
     it('reads dollars written in the usual ways', () => {
          expect(readPrice('6.5')).toBe(6.5)
          expect(readPrice('$6.50')).toBe(6.5)
          expect(readPrice('1,200')).toBe(1200)
          expect(readPrice('6,50')).toBe(6.5)
          expect(readPrice('2.345')).toBe(2.35)
     })

     it('refuses what is not a price', () => {
          expect(readPrice('')).toBeNull()
          expect(readPrice('free')).toBeNull()
          expect(readPrice('-3')).toBeNull()
          expect(readPrice('20000')).toBeNull()
     })
})

describe('readImportRows', () => {
     it('finds columns by heading in any order and language; leaves out blank rows', () => {
          const { dishes, problems, found } = readImportRows(
               [
                    ['My menu'],
                    ['តម្លៃ (USD)', 'Name (English)', 'category', 'nameKm', 'prepMinutes'],
                    ['6.50', 'Fish Amok', 'Khmer', 'អាម៉ុកត្រី', '15'],
                    ['', '', '', '', ''],
                    ['1', 'Iced coffee', 'Drinks', '', ''],
               ],
               HEADINGS,
          )
          expect(found).toBe(true)
          expect(problems).toEqual([])
          expect(
               dishes.map((d) => [d.row, d.category, d.name.en, d.name.km, d.price, d.prepMinutes]),
          ).toEqual([
               [3, 'Khmer', 'Fish Amok', 'អាម៉ុកត្រី', 6.5, 15],
               [5, 'Drinks', 'Iced coffee', '', 1, null],
          ])
     })

     it('lists rows with a mistake and keeps the others', () => {
          const { dishes, problems } = readImportRows(
               [
                    ['category', 'Name (English)', 'Price (USD)', 'prepMinutes'],
                    ['', 'No category', '1', ''],
                    ['Food', '', '1', ''],
                    ['Food', 'No price', '', ''],
                    ['Food', 'Slow', '2', '999'],
                    ['Food', 'x'.repeat(81), '2', ''],
                    ['Food', 'Good', '2', ''],
               ],
               HEADINGS,
          )
          expect(problems).toEqual([
               { row: 2, error: 'categoryMissing' },
               { row: 3, error: 'nameMissing' },
               { row: 4, error: 'priceInvalid' },
               { row: 5, error: 'prepInvalid' },
               { row: 6, error: 'nameTooLong' },
          ])
          expect(dishes.map((d) => d.name.en)).toEqual(['Good'])
     })

     it('says so when the file has no Name (English) column', () => {
          expect(
               readImportRows(
                    [
                         ['a', 'b'],
                         ['1', '2'],
                    ],
                    HEADINGS,
               ).found,
          ).toBe(false)
     })
})

describe('planImport', () => {
     const dish = (row: number, category: string, name: string) => ({
          row,
          category,
          name: { en: name, km: '', zh: '' },
          description: { en: '', km: '', zh: '' },
          price: 1,
          prepMinutes: null,
          photo: '',
     })

     it('matches categories by English name, adds the missing ones, skips dishes already there', () => {
          const plan = planImport(
               [
                    dish(2, 'khmer  CLASSICS', 'Fish Amok'),
                    dish(3, 'Khmer Classics', 'Lok Lak'),
                    dish(4, 'Drinks', 'Iced coffee'),
                    dish(5, 'drinks', 'Iced Coffee'),
               ],
               {
                    categories: [{ id: 7, name: 'Khmer Classics' }],
                    dishes: [{ id: 50, category: 7, name: 'fish amok', hasPhoto: true }],
               },
          )
          expect(plan.newCategories).toEqual(['Drinks'])
          expect(plan.dishes.map((d) => d.row)).toEqual([3, 4])
          expect(plan.skipped).toEqual([
               { row: 2, name: 'Fish Amok', reason: 'onMenu' },
               { row: 5, name: 'Iced Coffee', reason: 'twiceInFile' },
          ])
     })

     it('a dish already on the menu without a photo gets the one its row names; never replaces one', () => {
          const withPhoto = (row: number, name: string, photo: string) => ({
               ...dish(row, 'Drinks', name),
               photo,
          })
          const plan = planImport(
               [
                    withPhoto(2, 'Hot Coffee', 'photos/1-hot-coffee.jpg'),
                    withPhoto(3, 'Iced Tea', 'photos/2-iced-tea.jpg'),
                    withPhoto(4, 'Juice', ''),
                    withPhoto(5, 'hot coffee', 'photos/9-again.jpg'),
               ],
               {
                    categories: [{ id: 7, name: 'Drinks' }],
                    dishes: [
                         { id: 11, category: 7, name: 'Hot Coffee', hasPhoto: false },
                         { id: 12, category: 7, name: 'Iced Tea', hasPhoto: true },
                         { id: 13, category: 7, name: 'Juice', hasPhoto: false },
                    ],
               },
          )
          expect(plan.dishes).toEqual([])
          expect(plan.photosForExisting).toEqual([{ product: 11, path: 'photos/1-hot-coffee.jpg' }])
     })
})
