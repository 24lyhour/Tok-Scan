/**
 * The Sales summary's filters — business days, branch, shifts, sheets — read from the page's
 * address or the export form, pure. The page, the preview and the download use the same reader,
 * so they always show the same numbers.
 */
import { parseDayRange } from './day-range'
import { EXPORT_SHEETS, isExportSheet, type ExportSheetId } from './export-sheets'

export { daysBetween, MAX_REPORT_DAYS } from './day-range'

export const SUMMARY_SCOPES = ['outlet', 'all'] as const
export type SummaryScope = (typeof SUMMARY_SCOPES)[number]

export type SummaryFilters = {
     from: string
     to: string
     /** This branch, or every branch of the restaurant */
     scope: SummaryScope
     /** Shift tokens to keep (shiftToken); null = every shift */
     shifts: string[] | null
     sheets: ExportSheetId[]
}

type Params = Record<string, string | string[] | undefined>

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
const many = (v: string | string[] | undefined) =>
     v === undefined ? [] : Array.isArray(v) ? v : [v]

/**
 * Filters from the address (?from=2026-12-01&to=2026-12-02&scope=all&shift=Night&sheet=items).
 * Missing or wrong values fall back: today's business day, this branch, every shift, every
 * sheet; the days are made safe by parseDayRange (swapped, at most a quarter, none after today).
 */
export function parseSummaryFilters(params: Params, today: string): SummaryFilters {
     const { from, to } = parseDayRange(one(params.from), one(params.to), today)
     const shifts = many(params.shift).filter(Boolean)
     const sheets = many(params.sheet).filter(isExportSheet)
     return {
          from,
          to,
          scope: one(params.scope) === 'all' ? 'all' : 'outlet',
          shifts: shifts.length ? shifts : null,
          sheets: sheets.length ? sheets : [...EXPORT_SHEETS],
     }
}

/** The filters as an address query (the page link, the download link) */
export function summaryQuery(f: SummaryFilters, withSheets = false): string {
     const q = new URLSearchParams({ from: f.from, to: f.to })
     if (f.scope === 'all') q.set('scope', 'all')
     for (const s of f.shifts ?? []) q.append('shift', s)
     if (withSheets) for (const s of f.sheets) q.append('sheet', s)
     return q.toString()
}

/** Rows the export preview shows per sheet (the file has them all) */
export const PREVIEW_ROWS = 25

/** sales-summary_mahob_2026-12-01_2026-12-02.xlsx (one day: just that day) */
export const exportFileName = (slug: string, f: Pick<SummaryFilters, 'from' | 'to'>) =>
     `sales-summary_${slug}_${f.from}${f.to === f.from ? '' : `_${f.to}`}.xlsx`
