import { ClipboardList, Package, ReceiptText, Wallet, type LucideIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { inputClass } from '@/shared/components/form'
import { CountUp } from '@/shared/components/motion/count-up'
import { BarChart } from '@/shared/components/ui/bar-chart'
import { Note } from '@/shared/components/ui/note'
import { StatCard, TrendNote } from '@/shared/components/ui/stat-card'
import { APP_ROUTES } from '@/shared/config/app-routes'
import {
     formatDay,
     formatHour,
     formatMoney,
     interpolate,
     localizeDigits,
} from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { dayOf, REPORT_RANGES, restaurantHour } from '../logic/sales-report'
import { loadSalesReport } from '../server/sales-report'
import { ReportCard } from '@/shared/components/ui/report-card'
import { Categories, SummaryCard, TopProducts } from './components/report-cards'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function analyticsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('workspace')
     return { title: `${m.dashboard.tabs.analytics} · ${m.nav.items.dashboard}` }
}

/** About 8 labels under a chart, whatever the number of bars */
const labelEvery = (count: number) => Math.max(1, Math.ceil(count / 8))

/**
 * /dashboard/analytics — Dashboard → Analytics (guide p.16): the sales summary of a period (today,
 * 7 / 30 days, a quarter, or custom days) for the current branch: KPIs vs the period before, net
 * sales by day (by hour for a single day), the summary from gross to total collected, top
 * products, categories, peak hours.
 * Owner / admin only (guide: "View sales reports"). The route passes the Dashboard's tabs in
 * `tabs` (the reports module does not import the workspace).
 */
export async function AnalyticsPage({
     searchParams,
     tabs,
}: {
     searchParams: SearchParams
     tabs?: ReactNode
}) {
     const { payload, user, outlet, can } = await getOrgContext()
     const { m, locale } = await getTranslations('reports')
     if (!can.viewReports) return <Note className="mx-auto max-w-xl">{m.denied}</Note>

     const report = await loadSalesReport(payload, user, outlet.id, await searchParams, locale)
     const { summary, change, overTime, choice, today } = report
     const n = (value: number) => localizeDigits(value, locale)
     const vs =
          choice.range !== 'custom'
               ? m.vs[choice.range]
               : interpolate(report.days === 1 ? m.vs.customDay : m.vs.custom, {
                      days: n(report.days),
                 })
     const trend = (value: number | null) => (
          <TrendNote change={value} label={vs} none={m.noCompare} locale={locale} />
     )
     // The custom form starts from what is shown now
     const shown =
          choice.range === 'custom'
               ? { from: choice.from, to: choice.to }
               : { from: dayOf(report.period.from), to: today }

     const kpis: {
          id: keyof typeof m.kpi
          icon: LucideIcon
          value: ReactNode
          change: number | null
     }[] = [
          {
               id: 'net',
               icon: Wallet,
               value: <CountUp value={summary.net} format="money" locale={locale} />,
               change: change.net,
          },
          {
               id: 'orders',
               icon: ClipboardList,
               value: <CountUp value={summary.orders} locale={locale} />,
               change: change.orders,
          },
          {
               id: 'avgOrderValue',
               icon: ReceiptText,
               value:
                    summary.avgOrderValue === null ? (
                         '—'
                    ) : (
                         <CountUp value={summary.avgOrderValue} format="money" locale={locale} />
                    ),
               change: change.avgOrderValue,
          },
          {
               id: 'itemsSold',
               icon: Package,
               value: <CountUp value={summary.itemsSold} locale={locale} />,
               change: change.itemsSold,
          },
     ]

     const labelOf = (start: number) =>
          overTime.unit === 'hour'
               ? formatHour(restaurantHour(start), locale)
               : formatDay(start, locale)
     const every = labelEvery(overTime.buckets.length)
     const peak = overTime.peak === null ? null : overTime.buckets[overTime.peak]
     const hoursEvery = labelEvery(report.peakHours.length)

     return (
          <div className="mx-auto max-w-6xl space-y-5">
               {tabs}
               <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                         <p className="max-w-2xl text-sm text-ink-3">{m.intro}</p>
                         <p className="mt-1 text-xs font-medium text-ink-2">
                              {outlet.name} ·{' '}
                              {interpolate(m.period, {
                                   from: formatDay(report.period.from, locale),
                                   // `to` is the moment after the period (the next midnight, or now)
                                   to: formatDay(report.period.to - 1, locale),
                              })}
                         </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                         <nav
                              aria-label={m.ranges.label}
                              className="flex w-fit gap-1 rounded-xl bg-paper p-1"
                         >
                              {REPORT_RANGES.map((id) => (
                                   <Link
                                        key={id}
                                        href={`${APP_ROUTES.dashboardAnalytics}?range=${id}`}
                                        aria-current={id === choice.range ? 'page' : undefined}
                                        className={cn(
                                             'rounded-lg px-3 py-1.5 text-sm font-semibold',
                                             id === choice.range
                                                  ? 'bg-white text-ink shadow-sm'
                                                  : 'text-ink-3 hover:text-ink',
                                        )}
                                   >
                                        {m.ranges[id]}
                                   </Link>
                              ))}
                         </nav>
                         {/* Custom days: a plain GET form, so the address can be shared */}
                         <form
                              action={APP_ROUTES.dashboardAnalytics}
                              aria-label={m.ranges.custom}
                              className={cn(
                                   'flex flex-wrap items-end gap-2 rounded-xl p-1',
                                   choice.range === 'custom' && 'bg-paper',
                              )}
                         >
                              <input type="hidden" name="range" value="custom" />
                              <label className="space-y-1 text-xs font-medium text-ink-2">
                                   <span className="block">{m.sales.from}</span>
                                   <input
                                        type="date"
                                        name="from"
                                        defaultValue={shown.from}
                                        max={today}
                                        className={cn(inputClass, 'h-9 w-38')}
                                   />
                              </label>
                              <label className="space-y-1 text-xs font-medium text-ink-2">
                                   <span className="block">{m.sales.to}</span>
                                   <input
                                        type="date"
                                        name="to"
                                        defaultValue={shown.to}
                                        max={today}
                                        className={cn(inputClass, 'h-9 w-38')}
                                   />
                              </label>
                              <button
                                   type="submit"
                                   aria-current={choice.range === 'custom' ? 'page' : undefined}
                                   className="h-9 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper aria-[current=page]:border-brand-700 aria-[current=page]:text-brand-700"
                              >
                                   {m.ranges.custom}
                              </button>
                         </form>
                    </div>
               </header>

               <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {kpis.map(({ id, icon, value, change: c }) => (
                         <li key={id} data-kpi={id}>
                              <StatCard
                                   label={m.kpi[id]}
                                   icon={icon}
                                   value={value}
                                   footer={trend(c)}
                                   className="h-full"
                              />
                         </li>
                    ))}
               </ul>

               <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
                    <ReportCard
                         title={overTime.unit === 'hour' ? m.overTime.hour : m.overTime.day}
                         action={
                              peak &&
                              interpolate(m.overTime.peak, {
                                   label: labelOf(peak.start),
                                   amount: formatMoney(peak.net),
                              })
                         }
                    >
                         {peak === null ? (
                              <p className="text-sm text-ink-3">{m.overTime.empty}</p>
                         ) : (
                              <BarChart
                                   label={
                                        overTime.unit === 'hour' ? m.overTime.hour : m.overTime.day
                                   }
                                   highlight={overTime.peak}
                                   bars={overTime.buckets.map((b, i) => ({
                                        key: String(b.start),
                                        value: b.net,
                                        label: i % every === 0 ? labelOf(b.start) : '',
                                        description: interpolate(m.overTime.bar, {
                                             label: labelOf(b.start),
                                             amount: formatMoney(b.net),
                                             orders: n(b.orders),
                                        }),
                                   }))}
                              />
                         )}
                    </ReportCard>
                    <SummaryCard summary={summary} m={m.summary} />
               </section>

               <section className="grid items-start gap-4 lg:grid-cols-2">
                    <TopProducts rows={report.products} m={m.products} locale={locale} />
                    <Categories rows={report.categories} m={m.categories} locale={locale} />
               </section>

               <section className="grid items-start gap-4 lg:grid-cols-2">
                    {report.peakHours.length > 0 && (
                         <ReportCard title={m.peakHours.title} action={m.peakHours.subtitle}>
                              <BarChart
                                   label={m.peakHours.title}
                                   highlight={(() => {
                                        const best = Math.max(
                                             ...report.peakHours.map((h) => h.avgOrders),
                                        )
                                        return best > 0
                                             ? report.peakHours.findIndex(
                                                    (h) => h.avgOrders === best,
                                               )
                                             : null
                                   })()}
                                   bars={report.peakHours.map((h, i) => ({
                                        key: String(h.hour),
                                        value: h.avgOrders,
                                        label:
                                             i % hoursEvery === 0 ? formatHour(h.hour, locale) : '',
                                        description: interpolate(m.peakHours.bar, {
                                             hour: formatHour(h.hour, locale),
                                             count: n(h.avgOrders),
                                        }),
                                   }))}
                              />
                         </ReportCard>
                    )}
                    <ReportCard title={m.payments.title}>
                         <p className="text-sm text-ink-3">{m.payments.soon}</p>
                    </ReportCard>
               </section>
          </div>
     )
}
