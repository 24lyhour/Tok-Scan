/**
 * What the "Export to Excel" dialog keeps on this device, pure. Two parts:
 * - the choices (sheets, shifts): kept for every later export;
 * - the draft (open, days, branch, shifts, tab): kept only while the report page shows the same
 *   days and branch, so a reload brings the dialog back as it was.
 * Saved values may be old or edited by hand: anything unknown is dropped.
 */
import { EXPORT_SHEETS, type ExportSheetId } from './export-sheets'
import { SUMMARY_SCOPES, type SummaryFilters, type SummaryScope } from './summary-filters'

export const EXPORT_CHOICES_KEY = 'tok-scan:export:sales'
export const EXPORT_DRAFT_KEY = 'tok-scan:export:sales:draft'

export type ExportChoices = {
     sheets: ExportSheetId[]
     /** Shift tokens; null = every shift (shifts added later are included too) */
     shifts: string[] | null
}

export type ExportDraft = {
     /** The page's days and branch this draft belongs to (draftBase) */
     base: string
     open: boolean
     from: string
     to: string
     scope: SummaryScope
     /** Shift tokens; null = every shift; undefined = not changed in this draft */
     shifts?: string[] | null
     tab: ExportSheetId
}

export const DEFAULT_EXPORT_CHOICES: ExportChoices = { sheets: [...EXPORT_SHEETS], shifts: null }

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** The saved sheets, in file order; all of them if nothing saved is known any more */
export function keptSheets(raw: unknown): ExportSheetId[] {
     if (!Array.isArray(raw)) return [...EXPORT_SHEETS]
     const known = EXPORT_SHEETS.filter((id) => raw.includes(id))
     return raw.length && !known.length ? [...EXPORT_SHEETS] : known
}

/** The saved shifts that still exist; null (= every shift) if none of them does, or all do */
export function keptShifts(raw: unknown, all: readonly string[]): string[] | null {
     if (!Array.isArray(raw)) return null
     const known = all.filter((token) => raw.includes(token))
     if (raw.length && !known.length) return null
     return known.length === all.length ? null : known
}

/** Shifts to save: every shift = null, so a shift added later is in the next export too */
export function shiftsToKeep(chosen: readonly string[], all: readonly string[]): string[] | null {
     return all.length > 0 && all.every((token) => chosen.includes(token)) ? null : [...chosen]
}

/** Which page a draft belongs to: its days, branch and shift filter */
export function draftBase(initial: Pick<SummaryFilters, 'from' | 'to' | 'scope' | 'shifts'>) {
     return JSON.stringify([initial.from, initial.to, initial.scope, initial.shifts])
}

/** The saved draft, if it belongs to this page and still reads right */
export function keptDraft(raw: unknown, base: string): ExportDraft | null {
     if (!raw || typeof raw !== 'object') return null
     const d = raw as Partial<Record<keyof ExportDraft, unknown>>
     if (d.base !== base) return null
     if (typeof d.from !== 'string' || !DAY.test(d.from)) return null
     if (typeof d.to !== 'string' || !DAY.test(d.to) || d.to < d.from) return null
     if (!SUMMARY_SCOPES.includes(d.scope as SummaryScope)) return null
     const shifts =
          d.shifts === undefined || d.shifts === null
               ? d.shifts
               : Array.isArray(d.shifts)
                 ? d.shifts.filter((s): s is string => typeof s === 'string')
                 : undefined
     return {
          base,
          open: d.open === true,
          from: d.from,
          to: d.to,
          scope: d.scope as SummaryScope,
          shifts,
          tab: EXPORT_SHEETS.includes(d.tab as ExportSheetId)
               ? (d.tab as ExportSheetId)
               : 'summary',
     }
}
