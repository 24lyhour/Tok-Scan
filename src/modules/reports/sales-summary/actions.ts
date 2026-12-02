'use server'

import type { Sheet } from '../logic/export-sheets'
import { exportFileName, PREVIEW_ROWS } from '../logic/summary-filters'
import { salesSummaryFor } from './data'

export type ExportPreview =
     { ok: true; sheets: (Sheet & { totalRows: number })[]; fileName: string } | { ok: false }

/**
 * The export preview: the chosen sheets exactly as the .xlsx file will have them (the first rows
 * of each). `query` is the export's address query (from, to, scope, shift, sheet).
 */
export async function previewSalesSummary(query: string): Promise<ExportPreview> {
     const params: Record<string, string[]> = {}
     for (const [key, value] of new URLSearchParams(query)) (params[key] ??= []).push(value)
     const view = await salesSummaryFor(params)
     if (!view) return { ok: false }
     return {
          ok: true,
          fileName: exportFileName(view.organization.slug, view.filters),
          sheets: view.sheets.map((sheet) => ({
               ...sheet,
               rows: sheet.rows.slice(0, PREVIEW_ROWS),
               totalRows: sheet.rows.length,
          })),
     }
}
