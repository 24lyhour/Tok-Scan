import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { getTranslations } from '@/i18n/server'
import type { ConsoleContent } from '@/i18n/messages'
import { BarChart } from '@/shared/components/ui/bar-chart'
import { OrgAvatar } from '@/shared/components/ui/org-avatar'
import { ReportCard } from '@/shared/components/ui/report-card'
import { CONSOLE_ROUTES } from '@/shared/config/app-routes'
import {
     formatDate,
     formatDay,
     formatMoney,
     interpolate,
     localizeDigits,
     plural,
} from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { startOfRestaurantDay } from '@/shared/lib/time'

import { KpiRow } from '../organizations/kpi-row'
import { getConsoleContext } from '../server/context'
import { loadOverview, type OverviewData } from './data'

type Text = { m: ConsoleContent; locale: Locale }

const orgHref = (id: number) => `${CONSOLE_ROUTES.organizations}?org=${id}`
const approvalHref = (id: number) => `${CONSOLE_ROUTES.approvals}?org=${id}`
/** A bucket's day (YYYY-MM-DD) as a Date, for the day formatters */
const dayDate = (day: string) => startOfRestaurantDay(day)

/**
 * Console Overview — the console's home (/console): the KPI cards, GMV per day, what needs the
 * team (approvals waiting, trials ending), the top restaurants, plans and new sign-ups.
 * Every row opens that restaurant's panel on Organizations / Approvals.
 */
export async function OverviewPage() {
     const { payload } = await getConsoleContext()
     const { m, locale } = await getTranslations('console')
     const data = await loadOverview(payload)
     const text = { m, locale }

     return (
          <div className="space-y-4">
               <KpiRow kpis={data.kpis} m={m} locale={locale} />
               <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
                    <GmvCard data={data} {...text} />
                    <AttentionCard data={data} {...text} />
               </div>
               <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
                    <TopCard data={data} {...text} />
                    <PlansCard data={data} {...text} />
                    <SignupsCard data={data} {...text} />
               </div>
          </div>
     )
}

function GmvCard({ data, m, locale }: { data: OverviewData } & Text) {
     const copy = m.overview.gmv
     const days = data.gmvByDay
     const best = Math.max(0, ...days.map((d) => d.gmv))
     return (
          <ReportCard
               title={copy.title}
               action={interpolate(copy.subtitle, {
                    bills: plural(locale, data.gmvBills, m.overview.bills),
               })}
          >
               {best === 0 ? (
                    <p className="text-sm text-ink-3">{copy.empty}</p>
               ) : (
                    <BarChart
                         label={copy.chart}
                         highlight={days.findIndex((d) => d.gmv === best)}
                         bars={days.map((d, i) => ({
                              key: d.day,
                              value: d.gmv,
                              // Every 5th day, and always the last (today)
                              label:
                                   (days.length - 1 - i) % 5 === 0
                                        ? formatDay(dayDate(d.day), locale)
                                        : '',
                              description: interpolate(copy.day, {
                                   date: formatDay(dayDate(d.day), locale),
                                   amount: formatMoney(d.gmv, 'USD', { cents: true }),
                              }),
                         }))}
                    />
               )}
          </ReportCard>
     )
}

/** One restaurant in a list: avatar, name, a line under it, and something on the right */
function OrgLine({
     href,
     org,
     sub,
     end,
}: {
     href: string
     org: { name: string; color: string | null; logoUrl: string | null }
     sub: string
     end: ReactNode
}) {
     return (
          <li>
               <Link
                    href={href}
                    className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 outline-none hover:bg-paper focus-visible:ring-3 focus-visible:ring-brand-300"
               >
                    <OrgAvatar name={org.name} color={org.color} logoUrl={org.logoUrl} />
                    <span className="min-w-0 flex-1">
                         <span className="block truncate text-sm font-semibold text-ink">
                              {org.name}
                         </span>
                         <span className="block truncate text-xs text-ink-3">{sub}</span>
                    </span>
                    <span className="shrink-0 text-sm">{end}</span>
               </Link>
          </li>
     )
}

function AttentionCard({ data, m, locale }: { data: OverviewData } & Text) {
     const copy = m.overview.attention
     const clear =
          data.pending.length === 0 && data.trials.length === 0 && data.autoRenew.length === 0
     const n = (value: number) => localizeDigits(value, locale)
     const go = (label: string) => (
          <span className="inline-flex items-center gap-0.5 font-semibold text-brand-700 group-hover:underline">
               {label}
               <ChevronRight aria-hidden className="size-4" />
          </span>
     )
     return (
          <ReportCard title={copy.title} className="h-full">
               {clear ? (
                    <p className="text-sm text-ink-3">{copy.allClear}</p>
               ) : (
                    <div className="space-y-4">
                         {data.pending.length > 0 && (
                              <section aria-label={copy.pending}>
                                   <h3 className="mb-1 flex items-center justify-between text-xs font-semibold tracking-wide text-ink-3 uppercase">
                                        {copy.pending}
                                        <span className="rounded-full bg-saffron-100 px-2 py-0.5 text-[11px] text-ink normal-case">
                                             {n(data.kpis.pending)}
                                        </span>
                                   </h3>
                                   <ul>
                                        {data.pending.map((o) => (
                                             <OrgLine
                                                  key={o.id}
                                                  href={approvalHref(o.id)}
                                                  org={o}
                                                  sub={
                                                       o.waitingDays === 0
                                                            ? copy.waitingToday
                                                            : interpolate(copy.waiting, {
                                                                   days: plural(
                                                                        locale,
                                                                        o.waitingDays,
                                                                        m.kpi.days,
                                                                   ),
                                                              })
                                                  }
                                                  end={go(copy.review)}
                                             />
                                        ))}
                                   </ul>
                                   {data.pendingMore > 0 && (
                                        <Link
                                             href={CONSOLE_ROUTES.approvals}
                                             className="mt-1 inline-block text-xs font-semibold text-brand-700 hover:underline"
                                        >
                                             {interpolate(copy.more, {
                                                  count: n(data.pendingMore),
                                             })}
                                        </Link>
                                   )}
                              </section>
                         )}
                         {data.trials.length > 0 && (
                              <section aria-label={copy.trials}>
                                   <h3 className="mb-1 text-xs font-semibold tracking-wide text-ink-3 uppercase">
                                        {copy.trials}
                                   </h3>
                                   <ul>
                                        {data.trials.map((o) => (
                                             <OrgLine
                                                  key={o.id}
                                                  href={orgHref(o.id)}
                                                  org={o}
                                                  sub={interpolate(
                                                       o.ended ? copy.endedOn : copy.endsOn,
                                                       { date: formatDate(o.trialEndsAt, locale) },
                                                  )}
                                                  end={go(copy.open)}
                                             />
                                        ))}
                                   </ul>
                              </section>
                         )}
                         {data.autoRenew.length > 0 && (
                              <section
                                   aria-label={copy.autoRenew}
                                   data-testid="attention-auto-renew"
                              >
                                   <h3 className="mb-1 text-xs font-semibold tracking-wide text-ink-3 uppercase">
                                        {copy.autoRenew}
                                   </h3>
                                   <ul>
                                        {data.autoRenew.map((o) => (
                                             <OrgLine
                                                  key={o.id}
                                                  href={orgHref(o.id)}
                                                  org={o}
                                                  sub={
                                                       o.stopped
                                                            ? copy.autoRenewStopped
                                                            : interpolate(copy.autoRenewTries, {
                                                                   count: n(o.failures),
                                                                   error: o.lastError ?? '',
                                                              })
                                                  }
                                                  end={go(copy.open)}
                                             />
                                        ))}
                                   </ul>
                              </section>
                         )}
                    </div>
               )}
          </ReportCard>
     )
}

function TopCard({ data, m, locale }: { data: OverviewData } & Text) {
     const copy = m.overview.top
     return (
          <ReportCard title={copy.title} action={copy.subtitle}>
               {data.top.length === 0 ? (
                    <p className="text-sm text-ink-3">{copy.empty}</p>
               ) : (
                    <ol>
                         {data.top.map((o) => (
                              <OrgLine
                                   key={o.id}
                                   href={orgHref(o.id)}
                                   org={o}
                                   sub={`${m.plans[o.plan]} · ${plural(locale, o.bills, m.overview.bills)}`}
                                   end={
                                        <span className="tabular font-semibold text-ink">
                                             {formatMoney(o.gmv)}
                                        </span>
                                   }
                              />
                         ))}
                    </ol>
               )}
          </ReportCard>
     )
}

function PlansCard({ data, m, locale }: { data: OverviewData } & Text) {
     const copy = m.overview.plans
     const total = data.plans.reduce((sum, p) => sum + p.count, 0)
     return (
          <ReportCard
               title={copy.title}
               action={interpolate(copy.subtitle, { count: localizeDigits(total, locale) })}
          >
               <ul aria-label={copy.chart} className="space-y-3">
                    {data.plans.map((p) => (
                         <li key={p.plan} className="space-y-1">
                              <p className="flex justify-between text-sm">
                                   <span className="text-ink-2">{m.plans[p.plan]}</span>
                                   <span className="tabular font-semibold text-ink">
                                        {localizeDigits(p.count, locale)}
                                   </span>
                              </p>
                              <div aria-hidden className="h-2 overflow-hidden rounded-full bg-line">
                                   <div
                                        className="h-full rounded-full bg-brand-600 transition-[width] duration-500"
                                        style={{
                                             width: `${total ? (p.count / total) * 100 : 0}%`,
                                        }}
                                   />
                              </div>
                         </li>
                    ))}
               </ul>
          </ReportCard>
     )
}

function SignupsCard({ data, m, locale }: { data: OverviewData } & Text) {
     const copy = m.overview.signups
     const total = data.signups.reduce((sum, w) => sum + w.count, 0)
     const best = Math.max(0, ...data.signups.map((w) => w.count))
     return (
          <ReportCard
               title={copy.title}
               action={interpolate(copy.subtitle, { count: localizeDigits(total, locale) })}
          >
               <BarChart
                    label={copy.chart}
                    highlight={best > 0 ? data.signups.findIndex((w) => w.count === best) : null}
                    bars={data.signups.map((w, i) => ({
                         key: w.start,
                         value: w.count,
                         label: i % 2 === 1 ? formatDay(dayDate(w.start), locale) : '',
                         description: interpolate(copy.week, {
                              date: formatDay(dayDate(w.start), locale),
                              count: localizeDigits(w.count, locale),
                         }),
                    }))}
               />
          </ReportCard>
     )
}
