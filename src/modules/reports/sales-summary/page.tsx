import {
     Banknote,
     CalendarRange,
     CircleCheck,
     CircleX,
     ClipboardList,
     ReceiptText,
     RotateCcw,
     Settings2,
     TriangleAlert,
     Wallet,
     type LucideIcon,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { ShiftReportButton } from '@/modules/staff'
import { addDays, timeOf } from '@/modules/tenancy/rules'
import { inputClass } from '@/shared/components/form'
import { CountUp } from '@/shared/components/motion/count-up'
import { Note } from '@/shared/components/ui/note'
import { StatCard } from '@/shared/components/ui/stat-card'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDate, formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { ActiveFilters, type ReportChip } from '../components/active-filters'
import { DrawersReport } from '../components/drawers-report'
import { ShiftBreakdown } from '../components/shift-breakdown'
import { ReportCard } from '@/shared/components/ui/report-card'
import { ReportsTabs, SECTION_HREF, type ReportSection } from '../components/reports-tabs'
import { shiftHours } from '../components/shift-hours'
import { daysBetween } from '../logic/day-range'
import type { ExportSheetId } from '../logic/export-sheets'
import { summaryQuery } from '../logic/summary-filters'
import { shiftBreakdown } from '../logic/shift-breakdown'
import { parseTransactionsQuery } from '../logic/transactions'
import { loadDrawerReport } from '../server/cash-drawers'
import { ExportDialog } from './components/export-dialog'
import { SheetTable } from './components/sheet-table'
import { Transactions } from './components/transactions'
import { salesSummaryFor, transactionPayments } from './data'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function salesSummaryMetadata(section: ReportSection = 'summary'): Promise<Metadata> {
     const { m } = await getTranslations('reports')
     return { title: `${m.tabs[section]} · ${m.meta.title}` }
}

const money = (amount: number) => formatMoney(amount, 'USD', { cents: true })

/**
 * Sales Reports, the finance tabs — one business-day report, five views:
 *   /reports              Summary: key figures + the summary by business day and shift
 *   /reports/transactions every order, filtered (status, search, shift, staff) with its totals
 *   /reports/staff        sales by staff · /reports/items  item sales · /reports/journal  the journal
 *   /reports/drawers      the cash drawers of the days (dollars and Riel; read only)
 * Every tab shares the toolbar (business days, branch, quick picks, Export to Excel with a
 * preview) and keeps it in the address (?from=&to=&scope=). Owner / admin only.
 */
export async function SalesSummaryPage({
     searchParams,
     section = 'summary',
}: {
     searchParams: SearchParams
     section?: ReportSection
}) {
     const params = await searchParams
     const view = await salesSummaryFor(params)
     const { m } = await getTranslations('reports')
     if (!view) return <Note className="mx-auto max-w-xl">{m.denied}</Note>

     const s = m.sales
     const { filters, report, outlets, today, locale } = view
     const staffCopy = (await getTranslations('staff', locale)).m
     const methods = (await getTranslations('billing', locale)).m.methods
     const n = (value: number) => localizeDigits(value, locale)
     const sheet = (id: ExportSheetId) => view.sheets.find((x) => x.id === id)
     const base = SECTION_HREF[section]
     // Days, branch and shift: every tab, link and preset keeps them
     const query = summaryQuery(filters)
     const preset = (from: string, to: string) =>
          `${base}?${summaryQuery({ ...filters, from, to })}`
     const shiftsByBranch = outlets.map((o) => o.shifts)
     const shiftName = (token: string) =>
          token === 'outside' ? s.outside : token === 'all-day' ? s.allDay : token
     const shiftChoice = filters.shifts?.length === 1 ? filters.shifts[0]! : ''

     // The report-wide filters in use — one chip each, on every tab ("Clear all" → today, this branch)
     const defaults = { from: today, to: today, scope: 'outlet', shifts: null } as const
     const clearHref = `${base}?${summaryQuery({ ...filters, ...defaults })}`
     const txQuery = parseTransactionsQuery(params)
     const txFiltered =
          section === 'transactions' &&
          Boolean(
               txQuery.q ||
               txQuery.shift ||
               txQuery.fromTime ||
               txQuery.toTime ||
               txQuery.staff ||
               txQuery.tab !== 'all',
          )
     const reportChips: ReportChip[] = [
          ...(filters.from !== today || filters.to !== today
               ? [
                      {
                           label: s.chips.days,
                           value:
                                filters.from === filters.to
                                     ? filters.from
                                     : `${filters.from} – ${filters.to}`,
                           change: { from: today, to: today },
                      },
                 ]
               : []),
          ...(filters.scope === 'all'
               ? [{ label: s.branch, value: s.allBranches, change: { scope: 'outlet' as const } }]
               : []),
          ...(filters.shifts
               ? [
                      {
                           label: s.columns.shift,
                           value: filters.shifts
                                .map((t) => shiftName(t) + shiftHours(t, shiftsByBranch, locale))
                                .join(', '),
                           change: { shifts: null },
                      },
                 ]
               : []),
     ]
     const filtered = reportChips.length > 0 || txFiltered
     const presets = [
          { label: s.presets.today, from: today, to: today },
          { label: s.presets.yesterday, from: addDays(today, -1), to: addDays(today, -1) },
          { label: s.presets.week, from: addDays(today, -6), to: today },
          { label: s.presets.month, from: addDays(today, -29), to: today },
     ]
     const empty = report.orders.length === 0
     // Cash drawers (read only): the drawers opened on these days at these branches
     const drawers =
          section === 'drawers'
               ? await loadDrawerReport(view.payload, view.user, {
                      organizationId: view.organization.id,
                      outletIds: outlets.map((o) => o.id),
                      from: filters.from,
                      to: filters.to,
                 })
               : []
     const total = report.total
     // Sales by shift: the same shift over the days chosen — for two shifts or more
     const byShift = shiftBreakdown(report.shifts)
     const dayOf = (day: string) => formatDate(`${day}T12:00:00+07:00`, locale)
     const shiftsSubtitle = [
          filters.from === filters.to
               ? dayOf(filters.from)
               : `${dayOf(filters.from)} – ${dayOf(filters.to)}`,
          filters.scope === 'all' ? s.allBranches : outlets.map((o) => o.name).join(', '),
     ].join(' · ')

     const kpis: { id: string; label: string; icon: LucideIcon; value: ReactNode; note: string }[] =
          [
               {
                    id: 'net',
                    label: s.columns.net,
                    icon: Wallet,
                    value: <CountUp value={total.net} format="cents" locale={locale} />,
                    note: interpolate(s.kpiNotes.gross, {
                         amount: money(total.gross),
                         discounts: money(total.discounts),
                         refunds: money(total.refunds),
                    }),
               },
               {
                    id: 'total',
                    label: s.columns.total,
                    icon: Banknote,
                    value: <CountUp value={total.total} format="cents" locale={locale} />,
                    note: interpolate(s.kpiNotes.taxes, {
                         service: money(total.serviceCharge),
                         vat: money(total.vat),
                    }),
               },
               {
                    id: 'orders',
                    label: s.columns.orders,
                    icon: ClipboardList,
                    value: <CountUp value={total.orders} locale={locale} />,
                    note: interpolate(s.kpiNotes.days, {
                         count: n(daysBetween(filters.from, filters.to)),
                    }),
               },
               {
                    id: 'avg',
                    label: m.kpi.avgOrderValue,
                    icon: ReceiptText,
                    value: total.orders ? (
                         <CountUp value={total.net / total.orders} format="cents" locale={locale} />
                    ) : (
                         '—'
                    ),
                    note: s.kpiNotes.avg,
               },
               {
                    id: 'cancelled',
                    label: s.columns.cancelled,
                    icon: CircleX,
                    value: <CountUp value={total.cancelled} locale={locale} />,
                    note: interpolate(s.kpiNotes.cancelled, {
                         amount: money(total.cancelledValue),
                    }),
               },
          ]

     return (
          <div className="mx-auto max-w-6xl space-y-5">
               <ReportsTabs
                    active={section}
                    query={query}
                    counts={{ transactions: n(report.orders.length) }}
               />

               {/* Toolbar: a plain GET form, so the address can be bookmarked and shared */}
               <section
                    aria-label={s.toolbar}
                    className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-card"
               >
                    <div className="flex flex-wrap items-end gap-3">
                         {/* Starts afresh when the filters change (a chip, a preset, Clear all) */}
                         <form key={query} action={base} className="flex flex-wrap items-end gap-3">
                              <label className="space-y-1 text-xs font-medium text-ink-2">
                                   <span className="block">{s.from}</span>
                                   <input
                                        type="date"
                                        name="from"
                                        defaultValue={filters.from}
                                        max={today}
                                        className={cn(inputClass, 'h-10 w-40')}
                                   />
                              </label>
                              <label className="space-y-1 text-xs font-medium text-ink-2">
                                   <span className="block">{s.to}</span>
                                   <input
                                        type="date"
                                        name="to"
                                        defaultValue={filters.to}
                                        max={today}
                                        className={cn(inputClass, 'h-10 w-40')}
                                   />
                              </label>
                              <label className="space-y-1 text-xs font-medium text-ink-2">
                                   <span className="block">{s.branch}</span>
                                   <select
                                        name="scope"
                                        defaultValue={filters.scope}
                                        className={cn(inputClass, 'h-10 w-48')}
                                   >
                                        <option value="outlet">{view.outlet.name}</option>
                                        <option value="all">{s.allBranches}</option>
                                   </select>
                              </label>
                              <label className="space-y-1 text-xs font-medium text-ink-2">
                                   <span className="block">{s.columns.shift}</span>
                                   <select
                                        name="shift"
                                        defaultValue={shiftChoice}
                                        className={cn(inputClass, 'h-10 w-56')}
                                   >
                                        <option value="">{s.transactions.allShifts}</option>
                                        {view.shiftOptions.map((token) => (
                                             <option key={token} value={token}>
                                                  {shiftName(token)}
                                                  {shiftHours(token, shiftsByBranch, locale)}
                                             </option>
                                        ))}
                                   </select>
                              </label>
                              <button
                                   type="submit"
                                   className="h-10 rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-2"
                              >
                                   {s.show}
                              </button>
                              {filtered && (
                                   <Link
                                        href={clearHref}
                                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line px-4 text-sm font-semibold text-ink-2 hover:bg-paper hover:text-ink"
                                   >
                                        <RotateCcw aria-hidden className="size-4" />
                                        {s.transactions.clear}
                                   </Link>
                              )}
                         </form>
                         <div className="ml-auto">
                              <ExportDialog
                                   // New days or branch on the page = the dialog starts from them
                                   key={query}
                                   initial={filters}
                                   today={today}
                                   branchName={view.outlet.name}
                                   shiftOptions={view.shiftOptions.map((token) => ({
                                        token,
                                        label:
                                             token === 'outside'
                                                  ? s.outside
                                                  : token === 'all-day'
                                                    ? s.allDay
                                                    : token,
                                   }))}
                                   m={{ export: m.export, sales: s }}
                                   locale={locale}
                              />
                         </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3">
                         <nav aria-label={s.quickPick} className="flex flex-wrap gap-1">
                              {presets.map((p) => (
                                   <Link
                                        key={p.label}
                                        href={preset(p.from, p.to)}
                                        aria-current={
                                             p.from === filters.from && p.to === filters.to
                                                  ? 'page'
                                                  : undefined
                                        }
                                        className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink-2 hover:border-brand-300 hover:text-ink aria-[current=page]:border-brand-700 aria-[current=page]:bg-brand-700 aria-[current=page]:text-white"
                                   >
                                        {p.label}
                                   </Link>
                              ))}
                         </nav>
                         {/* The report's heading — the same lines open every sheet of the Excel file */}
                         <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
                              <span className="inline-flex items-center gap-1 font-semibold text-ink-2">
                                   <CalendarRange aria-hidden className="size-3.5" />
                                   {filters.from === filters.to
                                        ? interpolate(s.oneDay, { day: filters.from })
                                        : interpolate(s.period, {
                                               from: filters.from,
                                               to: filters.to,
                                          })}
                              </span>
                              <span>
                                   {view.organization.name} ·{' '}
                                   {outlets.map((o) => o.name).join(', ')}
                              </span>
                              {outlets.some((o) => o.vatTin) && (
                                   <span>
                                        {interpolate(s.vatTin, {
                                             tin: outlets.flatMap((o) => o.vatTin || []).join(', '),
                                        })}
                                   </span>
                              )}
                         </p>
                         <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-3 lg:ml-auto">
                              {outlets.map((o) => (
                                   <span key={o.id}>
                                        {interpolate(s.shiftsUsed, {
                                             list: o.shifts
                                                  .map((sh) =>
                                                       sh.key === 'all-day'
                                                            ? s.allDay
                                                            : `${sh.name} ${timeOf(sh.starts)}–${timeOf(sh.starts + sh.minutes)}`,
                                                  )
                                                  .join(' · '),
                                        })}
                                        {outlets.length > 1 && ` (${o.name})`}
                                   </span>
                              ))}
                              <Link
                                   href={APP_ROUTES.settingsShifts}
                                   className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                              >
                                   <Settings2 aria-hidden className="size-3.5" />
                                   {s.editShifts}
                              </Link>
                         </p>
                    </div>
               </section>

               {section !== 'transactions' && (
                    <ActiveFilters
                         chips={reportChips.map((chip) => ({
                              label: chip.label,
                              value: chip.value,
                              href: `${base}?${summaryQuery({ ...filters, ...chip.change })}`,
                         }))}
                         clearHref={clearHref}
                         copy={s.transactions}
                    />
               )}

               {section === 'summary' && (
                    <ul aria-label={s.keyFigures} className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                         {kpis.map(({ id, label, icon, value, note }) => (
                              <li key={id} data-kpi={id}>
                                   <StatCard
                                        label={label}
                                        icon={icon}
                                        value={value}
                                        footer={<p className="text-xs text-ink-3">{note}</p>}
                                        className="h-full"
                                   />
                              </li>
                         ))}
                    </ul>
               )}

               {/* By staff keeps its Staff shifts card: a shift can have no orders */}
               {section === 'drawers' ? (
                    <DrawersReport
                         drawers={drawers}
                         branches={new Map(outlets.map((o) => [o.id, o.name]))}
                         stampOf={view.stampOf}
                         copy={m.drawers}
                         locale={locale}
                    />
               ) : empty && section !== 'transactions' && section !== 'staff' ? (
                    <Note>{s.empty}</Note>
               ) : section === 'summary' ? (
                    <div className="space-y-4">
                         {byShift.length > 1 && (
                              <ShiftBreakdown
                                   shifts={byShift}
                                   total={total}
                                   nameOf={shiftName}
                                   hoursOf={(token) =>
                                        shiftHours(token, shiftsByBranch, locale).replace(
                                             /^ · /,
                                             '',
                                        )
                                   }
                                   subtitle={shiftsSubtitle}
                                   copy={s.byShift}
                                   columns={s.columns}
                                   locale={locale}
                              />
                         )}
                         <ReportCard title={s.shifts}>
                              {sheet('summary') && (
                                   <SheetTable sheet={sheet('summary')!} label={s.shifts} />
                              )}
                              <p className="mt-3 text-xs text-ink-3">{s.basis}</p>
                         </ReportCard>
                         {/* What came in by cash, KHQR, card… (guide p.16, decided 2026-12-07) */}
                         <ReportCard title={s.sheets.methods}>
                              {sheet('methods') && sheet('methods')!.rows.length > 1 ? (
                                   <SheetTable sheet={sheet('methods')!} label={s.sheets.methods} />
                              ) : (
                                   <p className="text-sm text-ink-3">{s.methodsEmpty}</p>
                              )}
                              <p className="mt-3 text-xs text-ink-3">{s.methodsNote}</p>
                         </ReportCard>
                    </div>
               ) : section === 'transactions' ? (
                    <Transactions
                         orders={report.orders}
                         filters={filters}
                         query={txQuery}
                         texts={view.texts}
                         stampOf={view.stampOf}
                         multiBranch={outlets.length > 1}
                         reportChips={reportChips}
                         defaults={defaults}
                         m={s}
                         locale={locale}
                         payments={await transactionPayments(view)}
                    />
               ) : section === 'staff' ? (
                    <div className="space-y-4">
                         {/* The money each person took (decided 2026-12-04), then who served what */}
                         <ReportCard title={s.sheets.collected}>
                              {sheet('collected') && sheet('collected')!.rows.length > 1 ? (
                                   <SheetTable
                                        sheet={sheet('collected')!}
                                        label={s.sheets.collected}
                                   />
                              ) : (
                                   <p className="text-sm text-ink-3">{s.collectedEmpty}</p>
                              )}
                              <p className="mt-3 text-xs text-ink-3">{s.collectedNote}</p>
                         </ReportCard>
                         {/* Every payment and refund, one per line, with who took it (one person's: ?taker=) */}
                         <ReportCard title={s.sheets.payments}>
                              <form
                                   method="get"
                                   action={base}
                                   className="mb-3 flex flex-wrap items-end gap-2"
                              >
                                   {[...new URLSearchParams(query)].map(([key, value], i) => (
                                        <input
                                             key={`${key}-${i}`}
                                             type="hidden"
                                             name={key}
                                             value={value}
                                        />
                                   ))}
                                   <label className="space-y-1 text-xs font-medium text-ink-2">
                                        <span className="block">{s.taker}</span>
                                        <select
                                             name="taker"
                                             defaultValue={view.taker}
                                             className={cn(inputClass, 'h-10 w-56')}
                                        >
                                             <option value="">{s.everyone}</option>
                                             {view.takers.map((name) => (
                                                  <option key={name} value={name}>
                                                       {name}
                                                  </option>
                                             ))}
                                        </select>
                                   </label>
                                   <button
                                        type="submit"
                                        className="h-10 rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-2"
                                   >
                                        {s.show}
                                   </button>
                              </form>
                              {sheet('payments') && sheet('payments')!.rows.length > 1 ? (
                                   <SheetTable
                                        sheet={sheet('payments')!}
                                        label={s.sheets.payments}
                                   />
                              ) : (
                                   <p className="text-sm text-ink-3">{s.paymentsEmpty}</p>
                              )}
                              <p className="mt-3 text-xs text-ink-3">{s.paymentsNote}</p>
                         </ReportCard>
                         {empty ? (
                              <Note>{s.empty}</Note>
                         ) : (
                              <ReportCard title={s.sheets.staff}>
                                   {sheet('staff') && (
                                        <SheetTable
                                             sheet={sheet('staff')!}
                                             label={s.sheets.staff}
                                        />
                                   )}
                                   <p className="mt-3 text-xs text-ink-3">{s.staffNote}</p>
                              </ReportCard>
                         )}
                         <ReportCard title={s.staffShifts}>
                              {sheet('shifts') && sheet('shifts')!.rows.length > 1 ? (
                                   <TranslationsProvider namespaces={['staff']}>
                                        <SheetTable
                                             sheet={sheet('shifts')!}
                                             label={s.staffShifts}
                                             rowActionLabel={staffCopy.report.view}
                                             rowAction={(i) => {
                                                  // A closed shift: its saved end-of-shift report
                                                  const one = view.staffShiftReports[i]
                                                  return one?.shift.report ? (
                                                       <ShiftReportButton
                                                            staffName={one.staffName}
                                                            shift={one.shift}
                                                            methods={methods}
                                                       />
                                                  ) : null
                                             }}
                                        />
                                   </TranslationsProvider>
                              ) : (
                                   <p className="text-sm text-ink-3">{s.staffShiftsEmpty}</p>
                              )}
                              <p className="mt-3 text-xs text-ink-3">{s.staffShiftsNote}</p>
                         </ReportCard>
                    </div>
               ) : section === 'items' ? (
                    <ReportCard title={s.items}>
                         {sheet('items') && <SheetTable sheet={sheet('items')!} label={s.items} />}
                    </ReportCard>
               ) : (
                    <ReportCard
                         title={s.journal}
                         action={
                              <span
                                   className={cn(
                                        'inline-flex items-center gap-1 font-semibold',
                                        report.balanced ? 'text-success' : 'text-error',
                                   )}
                              >
                                   {report.balanced ? (
                                        <CircleCheck aria-hidden className="size-3.5" />
                                   ) : (
                                        <TriangleAlert aria-hidden className="size-3.5" />
                                   )}
                                   {report.balanced ? s.balanced : s.unbalanced}
                              </span>
                         }
                    >
                         {sheet('journal') && (
                              <SheetTable sheet={sheet('journal')!} label={s.journal} />
                         )}
                         <p className="mt-3 text-xs text-ink-3">{s.journalNote}</p>
                    </ReportCard>
               )}
          </div>
     )
}
