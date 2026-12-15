import 'server-only'

import { interpolate } from '@/shared/i18n/format'
import { RESTAURANT_TIME_ZONE } from '@/shared/lib/time'

import { writeWorkbook } from '../server/excel'
import { shiftLabel } from '../logic/export-sheets'
import { exportFileName } from '../logic/summary-filters'
import { salesSummaryFor, type SummaryViewData } from './data'

/**
 * The heading every sheet starts with: who, which branches, which days, VAT TIN, shifts, when —
 * "by tok-scan" for the file sent with the daily summary (no one signed in)
 */
export function headingOf(view: SummaryViewData, generatedAt = new Date()): string[] {
     const s = view.m.sales
     const { from, to } = view.filters
     const at = new Intl.DateTimeFormat('en-GB', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: RESTAURANT_TIME_ZONE,
     }).format(generatedAt)
     const tins = view.outlets.filter((o) => o.vatTin).map((o) => o.vatTin)
     return [
          `${view.organization.name} · ${view.outlets.map((o) => o.name).join(', ')}`,
          from === to ? interpolate(s.oneDay, { day: from }) : interpolate(s.period, { from, to }),
          ...(tins.length ? [interpolate(s.vatTin, { tin: tins.join(', ') })] : []),
          ...view.outlets.map(
               (o) =>
                    interpolate(s.shiftsUsed, {
                         list: o.shifts.map((sh) => shiftLabel(sh, view.texts)).join(' · '),
                    }) + (view.outlets.length > 1 ? ` (${o.name})` : ''),
          ),
          interpolate(s.generated, {
               at,
               name: view.user ? view.user.name?.trim() || view.user.email : 'tok-scan',
          }),
     ]
}

/**
 * GET /reports/export?from=&to=&scope=&shift=&sheet= — the Sales summary as an .xlsx file, built
 * from the same sheets as the page and the preview. Owner / admin only.
 */
export async function exportSalesSummary(request: Request): Promise<Response> {
     const params: Record<string, string[]> = {}
     for (const [key, value] of new URL(request.url).searchParams) (params[key] ??= []).push(value)
     const view = await salesSummaryFor(params)
     if (!view) return new Response('Forbidden', { status: 403 })

     const file = await writeWorkbook({
          title: view.m.export.fileTitle,
          heading: headingOf(view),
          sheets: view.sheets,
          creator: 'tok-scan',
     })
     const name = exportFileName(view.organization.slug, view.filters)
     return new Response(new Uint8Array(file), {
          headers: {
               'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
               'Content-Disposition': `attachment; filename="${name}"`,
               'Cache-Control': 'no-store',
          },
     })
}
