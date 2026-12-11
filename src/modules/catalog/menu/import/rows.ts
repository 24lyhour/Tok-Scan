/**
 * Menu import (decided 2026-12-07), pure: a spreadsheet of dishes → checked rows → what to create.
 *
 *   one row per dish: Category · Name (English, Khmer, Chinese) · Price (USD) · Description (English,
 *   Khmer, Chinese) · Prep minutes · Photo (its file in the .zip that Export to Excel makes).
 *   Category, English name and price are required — the Add dish form's rules.
 *
 * Columns are found by their heading in any of the three languages (the template's headings), so
 * they may be in any order. Categories are matched by English name (any capitals); dishes already
 * on the menu (same English name in the same category) are skipped, never overwritten. Rows with a
 * mistake are left out and listed, the others are imported.
 */
import { CATEGORY_LIMITS } from '../../collections/categories/constants'
import { PRODUCT_LIMITS, toCents } from '../../collections/products/constants'

export const IMPORT_COLUMNS = [
     'category',
     'nameEn',
     'nameKm',
     'nameZh',
     'price',
     'descriptionEn',
     'descriptionKm',
     'descriptionZh',
     'prepMinutes',
     'photo',
] as const
export type ImportColumn = (typeof IMPORT_COLUMNS)[number]

export const IMPORT_LIMITS = {
     /** Dishes per file */
     rows: 500,
     /** File size */
     bytes: 2 * 1024 * 1024,
} as const

export type ImportRowError =
     | 'categoryMissing'
     | 'categoryTooLong'
     | 'nameMissing'
     | 'nameTooLong'
     | 'priceInvalid'
     | 'descriptionTooLong'
     | 'prepInvalid'

/** A dish ready to import. `row` = its row in the file (the heading is row 1) */
export type ImportDish = {
     row: number
     category: string
     name: { en: string; km: string; zh: string }
     description: { en: string; km: string; zh: string }
     price: number
     prepMinutes: number | null
     /** Its photo's path in the .zip (Export to Excel), '' = none */
     photo: string
}

export type ImportProblem = { row: number; error: ImportRowError }

/** The same text, compared without capitals or extra spaces */
export const sameText = (text: string) => text.trim().replace(/\s+/g, ' ').toLocaleLowerCase()

/**
 * CSV text → rows of cells: commas or semicolons (Excel in some languages saves with ";"), quoted
 * cells with commas, quotes ("") and line breaks inside, a leading byte-order mark.
 */
export function parseCsv(text: string): string[][] {
     const body = text.replace(/^﻿/, '')
     const firstLine = body.split(/\r?\n/, 1)[0] ?? ''
     const separator =
          (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
     const rows: string[][] = []
     let row: string[] = []
     let cell = ''
     let quoted = false
     for (let i = 0; i < body.length; i++) {
          const ch = body[i]!
          if (quoted) {
               if (ch === '"' && body[i + 1] === '"') {
                    cell += '"'
                    i++
               } else if (ch === '"') quoted = false
               else cell += ch
          } else if (ch === '"' && cell === '') quoted = true
          else if (ch === separator) {
               row.push(cell)
               cell = ''
          } else if (ch === '\n' || ch === '\r') {
               if (ch === '\r' && body[i + 1] === '\n') i++
               row.push(cell)
               rows.push(row)
               row = []
               cell = ''
          } else cell += ch
     }
     if (cell !== '' || row.length) {
          row.push(cell)
          rows.push(row)
     }
     return rows
}

/** "6.5", "$6.50", "1,200", "6,50" (comma as decimal) → USD to the cent; anything else → null */
export function readPrice(text: string): number | null {
     let t = text
          .trim()
          .replace(/^\$|\$$|usd$/gi, '')
          .trim()
     if (!t) return null
     // "6,50" (a decimal comma) vs "1,200" (thousands)
     if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.')
     else t = t.replace(/,/g, '')
     if (!/^\d+(\.\d+)?$/.test(t)) return null
     const value = Number(t)
     return value >= 0 && value <= PRODUCT_LIMITS.priceMax ? toCents(value) : null
}

/**
 * The file's rows → dishes and problems. `headings`: each column's heading in every language. The
 * heading row is the first row with a Name (English) heading; blank rows are left out.
 */
export function readImportRows(
     table: readonly (readonly string[])[],
     headings: Record<ImportColumn, readonly string[]>,
): { dishes: ImportDish[]; problems: ImportProblem[]; found: boolean } {
     const known = new Map<string, ImportColumn>()
     for (const id of IMPORT_COLUMNS) for (const h of headings[id]) known.set(sameText(h), id)
     const headingIndex = table.findIndex((r) =>
          r.some((cell) => known.get(sameText(cell)) === 'nameEn'),
     )
     if (headingIndex === -1) return { dishes: [], problems: [], found: false }
     const where = new Map<ImportColumn, number>()
     table[headingIndex]!.forEach((cell, i) => {
          const id = known.get(sameText(cell))
          if (id && !where.has(id)) where.set(id, i)
     })
     const cellOf = (r: readonly string[], id: ImportColumn) => {
          const i = where.get(id)
          return i === undefined ? '' : (r[i] ?? '').toString().trim().replace(/\s+/g, ' ')
     }

     const dishes: ImportDish[] = []
     const problems: ImportProblem[] = []
     table.slice(headingIndex + 1).forEach((r, i) => {
          const row = headingIndex + i + 2
          if (r.every((cell) => !cell?.toString().trim())) return
          const text = (id: ImportColumn) => cellOf(r, id)
          const category = text('category')
          const name = { en: text('nameEn'), km: text('nameKm'), zh: text('nameZh') }
          const description = {
               en: text('descriptionEn'),
               km: text('descriptionKm'),
               zh: text('descriptionZh'),
          }
          const price = readPrice(text('price'))
          const prepText = text('prepMinutes')
          const prep = prepText ? Number(prepText) : null
          const error: ImportRowError | null = !category
               ? 'categoryMissing'
               : category.length > CATEGORY_LIMITS.name
                 ? 'categoryTooLong'
                 : !name.en
                   ? 'nameMissing'
                   : Object.values(name).some((n) => n.length > PRODUCT_LIMITS.name)
                     ? 'nameTooLong'
                     : price === null
                       ? 'priceInvalid'
                       : Object.values(description).some(
                                (d) => d.length > PRODUCT_LIMITS.description,
                           )
                         ? 'descriptionTooLong'
                         : prep !== null &&
                             (!Number.isInteger(prep) ||
                                  prep < 1 ||
                                  prep > PRODUCT_LIMITS.prepMinutesMax)
                           ? 'prepInvalid'
                           : null
          if (error) problems.push({ row, error })
          else
               dishes.push({
                    row,
                    category,
                    name,
                    description,
                    price: price!,
                    prepMinutes: prep,
                    photo: text('photo').slice(0, 300),
               })
     })
     return { dishes, problems, found: true }
}

export type ImportPlan = {
     /** Categories to add (their English names, as first written in the file) */
     newCategories: string[]
     /** Dishes to add */
     dishes: ImportDish[]
     /** Rows left out: already on the menu, or twice in the file */
     skipped: { row: number; name: string; reason: 'onMenu' | 'twiceInFile' }[]
     /**
      * Dishes already on the menu with NO photo, whose row names one: they get it (an earlier
      * import without the photos is completed by importing the .zip again). Never replaces a photo.
      */
     photosForExisting: { product: number; path: string }[]
}

/** What the import will add, against what the menu has now */
export function planImport(
     dishes: readonly ImportDish[],
     existing: {
          categories: readonly { id: number; name: string }[]
          dishes: readonly { id: number; category: number; name: string; hasPhoto: boolean }[]
     },
): ImportPlan {
     const categoryId = new Map(existing.categories.map((c) => [sameText(c.name), c.id]))
     const onMenu = new Map(existing.dishes.map((d) => [`${d.category}|${sameText(d.name)}`, d]))
     const newCategories = new Map<string, string>()
     const seen = new Set<string>()
     const plan: ImportPlan = { newCategories: [], dishes: [], skipped: [], photosForExisting: [] }
     const gettingPhoto = new Set<number>()
     for (const dish of dishes) {
          const key = sameText(dish.category)
          const id = categoryId.get(key)
          const dishKey = `${key}|${sameText(dish.name.en)}`
          const there = id === undefined ? undefined : onMenu.get(`${id}|${sameText(dish.name.en)}`)
          if (there) {
               plan.skipped.push({ row: dish.row, name: dish.name.en, reason: 'onMenu' })
               if (dish.photo && !there.hasPhoto && !gettingPhoto.has(there.id)) {
                    gettingPhoto.add(there.id)
                    plan.photosForExisting.push({ product: there.id, path: dish.photo })
               }
          } else if (seen.has(dishKey)) {
               plan.skipped.push({ row: dish.row, name: dish.name.en, reason: 'twiceInFile' })
          } else {
               seen.add(dishKey)
               if (id === undefined && !newCategories.has(key))
                    newCategories.set(key, dish.category)
               plan.dishes.push(dish)
          }
     }
     plan.newCategories = [...newCategories.values()]
     return plan
}
