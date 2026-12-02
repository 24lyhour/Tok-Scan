import 'server-only'

import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { buildSheets, type SheetTexts } from '../logic/export-sheets'
import { parseSummaryFilters } from '../logic/summary-filters'
import { branchesOf, businessDayOf, loadSalesSummary } from '../server/sales-summary'

type Params = Record<string, string | string[] | undefined>

/** "2026-12-02 14:05" at the restaurant (Phnom Penh, UTC+7 all year) */
const stampOf = (ms: number) =>
     new Date(ms + 7 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ')
/** "14:05" at the restaurant */
const clockOf = (ms: number) => stampOf(ms).slice(11)

/**
 * The Sales summary for an address query — what the page shows, the preview previews and the
 * download writes. null when the signed-in member may not see sales reports (owner / admin only).
 */
export async function salesSummaryFor(params: Params) {
     const { payload, user, organization, outlet, canEdit } = await getOrgContext()
     if (!canEdit) return null
     const branches = await branchesOf(payload, user, organization)
     // Today: this branch's business day — for all branches, the latest of theirs (a branch whose
     // day starts earlier may already be on the next one)
     // (the preview and the download send every value as a list: ?scope=all → ['all'])
     const today =
          [params.scope].flat()[0] === 'all'
               ? branches
                      .map((b) => businessDayOf(organization, b))
                      .reduce((a, b) => (b > a ? b : a), businessDayOf(organization, outlet))
               : businessDayOf(organization, outlet)
     const filters = parseSummaryFilters(params, today)
     const { m, locale } = await getTranslations('reports')
     const ordering = (await getTranslations('ordering', locale)).m
     const data = await loadSalesSummary({
          payload,
          user,
          organization,
          outlet,
          branches,
          filters,
          locale,
     })

     const s = m.sales
     const texts: SheetTexts = {
          sheets: s.sheets,
          columns: s.columns,
          allDay: s.allDay,
          outside: s.outside,
          dayTotal: s.dayTotal,
          grandTotal: s.grandTotal,
          nobody: s.nobody,
          noLongerOnMenu: s.noLongerOnMenu,
          accounts: s.accounts,
          memo: s.memo,
          status: ordering.staff.status,
     }
     const sheets = buildSheets(data.report, filters.sheets, texts, {
          multiBranch: data.outlets.length > 1,
          timeOf: clockOf,
     })
     return {
          ...data,
          today,
          organization,
          outlet,
          user,
          m,
          locale,
          texts,
          sheets,
          stampOf,
     }
}
export type SalesSummaryView = NonNullable<Awaited<ReturnType<typeof salesSummaryFor>>>
