import 'server-only'

import type { Payload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import type { BillingContent, OrderingContent, ReportsContent } from '@/i18n/messages'
import { getTranslations } from '@/i18n/server'
import { loadStaffShifts, type ReportShift } from '@/modules/staff'
import { getOrgContext } from '@/modules/tenancy'
import type { Organization, Outlet, User } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'
import type { Locale } from '@/shared/i18n/locales'

import {
     buildSheets,
     type SheetTexts,
     shiftLabel,
     shiftToken,
     type StaffShiftLine,
} from '../logic/export-sheets'
import { parseSummaryFilters, type SummaryFilters } from '../logic/summary-filters'
import { paymentsOfOrders } from '../server/order-payments'
import { loadCollected } from '../server/staff-collected'
import { type Branch, branchesOf, businessDayOf, loadSalesSummary } from '../server/sales-summary'

type Params = Record<string, string | string[] | undefined>

/** "2026-12-02 14:05" at the restaurant (Phnom Penh, UTC+7 all year) */
const stampOf = (ms: number) =>
     new Date(ms + 7 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ')
/** "14:05" at the restaurant */
const clockOf = (ms: number) => stampOf(ms).slice(11)

/** The labels the report's sheets and its Transactions list use */
function sheetTextsOf(
     s: ReportsContent['sales'],
     ordering: OrderingContent,
     billing: BillingContent,
): SheetTexts {
     return {
          sheets: s.sheets,
          columns: s.columns,
          methods: billing.methods,
          kinds: s.kinds,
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
}

/**
 * The Sales summary for an address query — what the page shows, the preview previews and the
 * download writes. null when the signed-in member may not see sales reports (owner / admin, or a
 * manager signed in on a staff device — guide p.17).
 */
export async function salesSummaryFor(params: Params) {
     const { payload, user, organization, outlet, can } = await getOrgContext()
     if (!can.viewReports) return null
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
     const { locale } = await getTranslations('reports')
     const view = await summaryView({
          payload,
          user,
          organization,
          outlet,
          branches,
          filters,
          locale,
          taker: [params.taker].flat()[0] ?? '',
     })
     return { ...view, user, today }
}
export type SalesSummaryView = NonNullable<Awaited<ReturnType<typeof salesSummaryFor>>>

/**
 * The Sales summary's numbers and sheets for these filters — the page's and the download's, and
 * (with `user` null, read as tok-scan itself) the Excel file sent with the daily Telegram summary.
 */
export async function summaryView({
     payload,
     user,
     organization,
     outlet,
     branches,
     filters,
     locale,
     taker,
}: {
     payload: Payload
     /** null = tok-scan itself (the daily summary) */
     user: User | null
     organization: Organization
     outlet: Pick<Outlet, 'id' | 'name' | 'vatTin' | 'shiftMode' | 'shifts'>
     branches: readonly Branch[]
     filters: SummaryFilters
     locale: Locale
     /** Keep one person's payments ('' = everyone's) */
     taker: string
}) {
     const m = getNamespace(locale, 'reports')
     const ordering = getNamespace(locale, 'ordering')
     const staff = getNamespace(locale, 'staff')
     const billing = getNamespace(locale, 'billing')
     const data = await loadSalesSummary({
          payload,
          user,
          organization,
          outlet,
          branches,
          filters,
          locale,
     })

     const texts = sheetTextsOf(m.sales, ordering, billing)
     // The money each person took (Collected by staff), in the same days, branches and shifts
     // and each payment / refund on its own line (Payments by staff, ?taker= keeps one person's)
     const taken =
          filters.sheets.includes('collected') ||
          filters.sheets.includes('payments') ||
          filters.sheets.includes('methods')
               ? await loadCollected(payload, user, {
                      organizationId: organization.id,
                      outlets: data.outlets,
                      filters,
                 })
               : { collected: [], payments: [], methods: [] }
     const collected = taken.collected
     const takers = [...new Set(taken.payments.map((l) => l.takenBy))].sort((a, b) =>
          a.localeCompare(b),
     )
     const payments = taker ? taken.payments.filter((l) => l.takenBy === taker) : taken.payments
     // Every staff shift of the period (Module 12), in the shifts the filter keeps
     const branchName = new Map(data.outlets.map((o) => [o.id, o.name]))
     const shiftRows = (
          await loadStaffShifts(payload, user, {
               organizationId: organization.id,
               outletIds: data.outlets.map((o) => o.id),
               from: filters.from,
               to: filters.to,
          })
     ).filter((row) => {
          const shift = row.shift.key === 'outside' ? null : row.shift
          return !filters.shifts || filters.shifts.includes(shiftToken(shift))
     })
     const staffShifts: StaffShiftLine[] = shiftRows.map((row) => ({
          day: row.businessDay,
          branch: branchName.get(row.outletId) ?? '',
          staff: row.staff.name,
          role: row.staff.role ? staff.roles[row.staff.role] : '',
          shift: shiftLabel(row.shift.key === 'outside' ? null : row.shift, texts),
          clockIn: row.clockIn,
          clockOut: row.clockOut,
          status: row.closedBy ? staff.report.closedBy[row.closedBy] : staff.report.open,
          workedMinutes: row.report?.workedMinutes ?? null,
          breakMinutes: row.report?.breakMinutes ?? null,
          served: row.report?.served ?? null,
          net: row.report?.net ?? null,
          total: row.report?.total ?? null,
          money: row.report?.money ?? null,
     }))
     // Each shift's end-of-shift report, in the sheet's row order (Sales Reports → View report)
     const staffShiftReports: { staffName: string; shift: ReportShift }[] = shiftRows.map(
          (row) => ({
               staffName: row.staff.name,
               shift: {
                    id: row.id,
                    businessDay: row.businessDay,
                    shiftName: shiftLabel(row.shift.key === 'outside' ? null : row.shift, texts),
                    clockIn: row.clockIn,
                    clockOut: row.clockOut,
                    report: row.report,
                    closedBy: row.closedBy,
               },
          }),
     )
     const sheets = buildSheets(data.report, filters.sheets, texts, {
          multiBranch: data.outlets.length > 1,
          timeOf: clockOf,
          staffShifts,
          collected,
          payments,
          methods: taken.methods,
     })
     return {
          ...data,
          payload,
          organization,
          outlet,
          user,
          m,
          locale,
          texts,
          sheets,
          staffShiftReports,
          takers,
          taker,
          stampOf,
     }
}
export type SummaryViewData = Awaited<ReturnType<typeof summaryView>>

/**
 * Sales Reports → Transactions → Payment (decided 2026-12-04): how each paid order of the list was
 * paid — "Cash · INV-…", opening its receipt.
 */
export async function transactionPayments(view: SalesSummaryView) {
     const methods = (await getTranslations('billing', view.locale)).m.methods
     const paid = await paymentsOfOrders(
          view.payload,
          view.user,
          view.organization.id,
          view.report.orders.map((o) => o.id),
     )
     return Object.fromEntries(
          Object.entries(paid).map(([id, p]) => [
               Number(id),
               {
                    label: [p.methods.map((x) => methods[x]).join(' + '), p.invoice]
                         .filter(Boolean)
                         .join(' · '),
                    href: APP_ROUTES.receipt(p.invoice),
               },
          ]),
     )
}
