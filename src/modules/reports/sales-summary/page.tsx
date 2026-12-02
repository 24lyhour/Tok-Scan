import { CircleCheck, TriangleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { getTranslations } from '@/i18n/server'
import { addDays, timeOf } from '@/modules/tenancy/rules'
import { inputClass } from '@/shared/components/form'
import { Note } from '@/shared/components/ui/note'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { ReportCard } from '../components/report-card'
import { ReportsTabs } from '../components/reports-tabs'
import type { ExportSheetId } from '../logic/export-sheets'
import { summaryQuery } from '../logic/summary-filters'
import { parseTransactionsQuery } from '../logic/transactions'
import { ExportDialog } from './components/export-dialog'
import { SheetTable } from './components/sheet-table'
import { Transactions } from './components/transactions'
import { salesSummaryFor } from './data'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function salesSummaryMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('reports')
     return { title: `${m.tabs.summary} · ${m.meta.title}` }
}

/**
 * /reports — Sales Reports → Sales summary: the closing report per business day and shift (finance).
 * Filters: business days (any From / To), this branch or all branches. Shows the summary by shift,
 * the transactions (filter by status, shift, staff, search — with their totals), sales by staff,
 * item sales and the journal — the same sheets the Excel export writes ("Export to Excel" opens a
 * preview first). Owner / admin only.
 */
export async function SalesSummaryPage({ searchParams }: { searchParams: SearchParams }) {
     const params = await searchParams
     const view = await salesSummaryFor(params)
     const { m } = await getTranslations('reports')
     if (!view) return <Note className="mx-auto max-w-xl">{m.denied}</Note>

     const s = m.sales
     const { filters, report, outlets, today, locale } = view
     const sheet = (id: ExportSheetId) => view.sheets.find((x) => x.id === id)
     const preset = (from: string, to: string) =>
          `${APP_ROUTES.reports}?${summaryQuery({ ...filters, from, to, shifts: null })}`
     const presets = [
          { label: s.presets.today, from: today, to: today },
          { label: s.presets.yesterday, from: addDays(today, -1), to: addDays(today, -1) },
          { label: s.presets.week, from: addDays(today, -6), to: today },
     ]
     const empty = report.orders.length === 0

     return (
          <div className="mx-auto max-w-6xl space-y-5">
               <ReportsTabs active="summary" />
               <p className="max-w-3xl text-sm text-ink-3">{s.intro}</p>

               {/* Filters: a plain GET form, so the address can be bookmarked and shared */}
               <form
                    action={APP_ROUTES.reports}
                    className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4 shadow-card"
               >
                    <label className="space-y-1 text-xs font-medium text-ink-2">
                         <span className="block">{s.from}</span>
                         <input
                              type="date"
                              name="from"
                              defaultValue={filters.from}
                              className={cn(inputClass, 'w-40')}
                         />
                    </label>
                    <label className="space-y-1 text-xs font-medium text-ink-2">
                         <span className="block">{s.to}</span>
                         <input
                              type="date"
                              name="to"
                              defaultValue={filters.to}
                              className={cn(inputClass, 'w-40')}
                         />
                    </label>
                    <label className="space-y-1 text-xs font-medium text-ink-2">
                         <span className="block">{s.branch}</span>
                         <select
                              name="scope"
                              defaultValue={filters.scope}
                              className={cn(inputClass, 'w-48')}
                         >
                              <option value="outlet">{view.outlet.name}</option>
                              <option value="all">{s.allBranches}</option>
                         </select>
                    </label>
                    <button
                         type="submit"
                         className="h-10 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper"
                    >
                         {s.show}
                    </button>
                    <div className="flex flex-wrap gap-1">
                         {presets.map((p) => (
                              <Link
                                   key={p.label}
                                   href={preset(p.from, p.to)}
                                   aria-current={
                                        p.from === filters.from && p.to === filters.to
                                             ? 'page'
                                             : undefined
                                   }
                                   className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-3 hover:text-ink aria-[current=page]:bg-paper aria-[current=page]:text-ink"
                              >
                                   {p.label}
                              </Link>
                         ))}
                    </div>
                    <div className="ml-auto">
                         <ExportDialog
                              initial={filters}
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
               </form>

               {/* The report's heading — the same lines open every sheet of the Excel file */}
               <header className="rounded-2xl border border-line bg-white p-5 shadow-card">
                    <h2 className="text-base font-bold text-ink">
                         {view.organization.name} · {outlets.map((o) => o.name).join(', ')}
                    </h2>
                    <p className="mt-1 text-sm text-ink-2">
                         {filters.from === filters.to
                              ? interpolate(s.oneDay, { day: filters.from })
                              : interpolate(s.period, { from: filters.from, to: filters.to })}
                         {outlets.some((o) => o.vatTin) &&
                              ` · ${interpolate(s.vatTin, {
                                   tin: outlets.flatMap((o) => o.vatTin || []).join(', '),
                              })}`}
                    </p>
                    <ul className="mt-2 space-y-0.5 text-xs text-ink-3">
                         {outlets.map((o) => (
                              <li key={o.id}>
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
                              </li>
                         ))}
                    </ul>
                    <Link
                         href={APP_ROUTES.settingsShifts}
                         className="mt-2 inline-block text-xs font-semibold text-brand-700 hover:underline"
                    >
                         {s.editShifts}
                    </Link>
               </header>

               {empty ? (
                    <Note>{s.empty}</Note>
               ) : (
                    <>
                         <ReportCard title={s.shifts}>
                              {sheet('summary') && (
                                   <SheetTable sheet={sheet('summary')!} label={s.shifts} />
                              )}
                              <p className="mt-3 text-xs text-ink-3">{s.basis}</p>
                         </ReportCard>

                         <Transactions
                              orders={report.orders}
                              filters={filters}
                              query={parseTransactionsQuery(params)}
                              texts={view.texts}
                              stampOf={view.stampOf}
                              multiBranch={outlets.length > 1}
                              m={s}
                              locale={locale}
                         />

                         <section className="grid items-start gap-4 lg:grid-cols-2">
                              <ReportCard title={s.staff}>
                                   {sheet('staff') && (
                                        <SheetTable sheet={sheet('staff')!} label={s.staff} />
                                   )}
                                   <p className="mt-3 text-xs text-ink-3">{s.staffNote}</p>
                              </ReportCard>
                              <ReportCard title={s.items}>
                                   {sheet('items') && (
                                        <SheetTable sheet={sheet('items')!} label={s.items} />
                                   )}
                              </ReportCard>
                         </section>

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
                    </>
               )}
          </div>
     )
}
