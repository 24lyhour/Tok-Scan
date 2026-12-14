import { redirect } from 'next/navigation'
import {
     CircleCheck,
     ClipboardList,
     Clock,
     ReceiptText,
     UserRound,
     Wallet,
     type LucideIcon,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { getTranslations } from '@/i18n/server'
import { MANAGER_ROLES } from '@/modules/core/payload'
import { LATE_AFTER_MINUTES } from '@/modules/ordering/rules'
import { loadDashboard, type BestSeller } from '@/modules/reports'
import { PlanNotice } from '@/modules/subscriptions'
import { TableStatusGrid } from '@/modules/tables/rules'
import { ChecklistCard } from '@/modules/tenancy'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { CountUp } from '@/shared/components/motion/count-up'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { Note } from '@/shared/components/ui/note'
import { StatCard, StatNote, TrendNote } from '@/shared/components/ui/stat-card'
import { interpolate, localizeDigits } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { APP_ROUTES } from '@/shared/config/app-routes'

import { getWorkspaceContext } from '../server/context'
import { DashboardTabs } from './dashboard-tabs'

type KpiId = 'revenue' | 'orders' | 'pending' | 'completed' | 'customers' | 'avgTicket'

/**
 * Dashboard → Overview (guide p.8): the "Get <restaurant> live" checklist of the chosen outlet
 * (p.22; kept once finished, decided 2026-12-14), the plan notice when the plan needs the owner (subscriptions), today's numbers (from the reports module), best sellers, and the outlet's tables live.
 * Re-read every 30 s. The app layout (AppShell) adds the sidebar and top bar. Built from shared
 * pieces: ChecklistCard · StatCard · Card · TableStatusGrid · Note.
 */
export async function DashboardPage() {
     const ctx = await getWorkspaceContext()
     if (ctx.staffMode && !ctx.can.viewDashboard) redirect(APP_ROUTES.myShift)
     const { m, locale } = await getTranslations('workspace')
     const onboarding = (await getTranslations('onboarding', locale)).m
     const common = (await getTranslations('common', locale)).m
     const copy = m.dashboard
     const n = (value: number) => localizeDigits(value, locale)
     // The owner always sees the outlet's checklist ("All set" once done); staff devices have none
     const showChecklist = ctx.rows.length > 0
     const onTrial = ctx.plan.tier === 'trial'

     const { sales, tableStatus } = await loadDashboard(
          ctx.payload,
          ctx.user,
          ctx.outlet.id,
          locale,
     )
     const tables = ctx.tables.map((t) => ({
          id: t.id,
          number: t.number,
          label: t.label,
          zone: t.zone,
          status: tableStatus[t.id] ?? ('available' as const),
     }))
     const inUse = tables.filter((t) => t.status !== 'available').length

     /** "↑ 12.4% vs this time yesterday" */
     const trend = (change: number | null) => (
          <TrendNote
               change={change}
               label={copy.trend.vsYesterday}
               none={copy.trend.noCompare}
               locale={locale}
          />
     )

     const kpis: { id: KpiId; icon: LucideIcon; value: ReactNode; footer: ReactNode }[] = [
          {
               id: 'revenue',
               icon: Wallet,
               value: <CountUp value={sales.revenue.value} format="money" locale={locale} />,
               footer: trend(sales.revenue.change),
          },
          {
               id: 'orders',
               icon: ClipboardList,
               value: <CountUp value={sales.orders.value} locale={locale} />,
               footer: trend(sales.orders.change),
          },
          {
               id: 'pending',
               icon: Clock,
               value: <CountUp value={sales.pending.value} locale={locale} />,
               footer: sales.pending.late ? (
                    <StatNote tone="alert">
                         {interpolate(copy.trend.late, {
                              count: n(sales.pending.late),
                              minutes: n(LATE_AFTER_MINUTES),
                         })}
                    </StatNote>
               ) : (
                    <StatNote>
                         {sales.pending.value ? copy.trend.onTime : copy.trend.nothingWaiting}
                    </StatNote>
               ),
          },
          {
               id: 'completed',
               icon: CircleCheck,
               value: <CountUp value={sales.completed.value} locale={locale} />,
               footer:
                    sales.completed.rate === null ? null : (
                         <StatNote>
                              {interpolate(copy.trend.served, { rate: n(sales.completed.rate) })}
                         </StatNote>
                    ),
          },
          // Customers arrive with the Customers module
          {
               id: 'customers',
               icon: UserRound,
               value: '—',
               footer: <StatNote>{common.states.soon}</StatNote>,
          },
          {
               id: 'avgTicket',
               icon: ReceiptText,
               value:
                    sales.avgTicket.value === null ? (
                         '—'
                    ) : (
                         <CountUp value={sales.avgTicket.value} format="money" locale={locale} />
                    ),
               footer: sales.avgTicket.value === null ? null : trend(sales.avgTicket.change),
          },
     ]
     const quiet = sales.placedToday === 0 && sales.pending.value === 0

     return (
          <div className="mx-auto max-w-6xl space-y-5">
               {/* Numbers, not tasks: every 30 s is fresh enough and spares the database */}
               <LiveRefresh seconds={30} />
               <DashboardTabs active="overview" />
               {/* Only when the plan needs the owner: trial ending, plan ending, invoice to pay */}
               {!ctx.staffMode && MANAGER_ROLES.includes(ctx.role) && (
                    <PlanNotice payload={ctx.payload} organization={ctx.organization} />
               )}
               {showChecklist && (
                    <section
                         className={cn(
                              'grid gap-4',
                              onTrial && 'lg:grid-cols-[minmax(0,1fr)_18rem]',
                         )}
                    >
                         <ChecklistCard
                              rows={ctx.rows}
                              title={interpolate(onboarding.goLive.title, {
                                   name: ctx.organization.name,
                              })}
                              m={onboarding.goLive}
                              locale={locale}
                              soonLabel={common.states.soon}
                         />
                         {/* "…during the free trial. Choose and pay for a plan…": trial only */}
                         {onTrial && (
                              <Note className="h-fit">{onboarding.goLive.approvalNote}</Note>
                         )}
                    </section>
               )}

               <section aria-label={m.nav.items.dashboard}>
                    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                         {kpis.map(({ id, icon, value, footer }) => (
                              <li key={id} data-kpi={id}>
                                   <StatCard
                                        label={copy.kpi[id]}
                                        icon={icon}
                                        value={value}
                                        footer={footer}
                                        className="h-full"
                                   />
                              </li>
                         ))}
                    </ul>
                    <p className="mt-2 text-xs text-ink-3">
                         {quiet ? copy.noOrders : copy.salesNote}
                    </p>
               </section>

               <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <Card className="gap-4 rounded-2xl py-5 ring-line">
                         <CardHeader className="px-5">
                              <CardTitle className="text-base font-semibold text-ink">
                                   {copy.liveTables}
                              </CardTitle>
                              <CardAction className="flex items-center gap-3 text-xs">
                                   <span className="text-ink-3">
                                        {interpolate(copy.inUse, {
                                             used: n(inUse),
                                             total: n(tables.length),
                                        })}
                                   </span>
                                   <Link
                                        href={APP_ROUTES.tables}
                                        className="font-semibold text-brand-700 hover:underline"
                                   >
                                        {copy.editTables}
                                   </Link>
                              </CardAction>
                         </CardHeader>
                         <CardContent className="px-5">
                              <TableStatusGrid
                                   locale={locale}
                                   statusLabels={copy.legend}
                                   tables={tables}
                              />
                         </CardContent>
                    </Card>

                    <BestSellers
                         dishes={sales.bestSellers}
                         copy={copy.bestSellers}
                         count={(q) => interpolate(copy.bestSellers.sold, { count: n(q) })}
                    />
               </section>
          </div>
     )
}

/** Today's top dishes by quantity, each with a bar relative to the first (guide p.8) */
function BestSellers({
     dishes,
     copy,
     count,
}: {
     dishes: BestSeller[]
     copy: { title: string; period: string; empty: string }
     count: (quantity: number) => string
}) {
     const top = dishes[0]?.quantity ?? 0
     return (
          <Card className="h-fit gap-4 rounded-2xl py-5 ring-line">
               <CardHeader className="px-5">
                    <CardTitle className="text-base font-semibold text-ink">{copy.title}</CardTitle>
                    <CardAction className="text-xs text-ink-3">{copy.period}</CardAction>
               </CardHeader>
               <CardContent className="px-5">
                    {dishes.length === 0 ? (
                         <p className="text-sm text-ink-3">{copy.empty}</p>
                    ) : (
                         <ol aria-label={copy.title} className="space-y-3">
                              {dishes.map((dish) => (
                                   <li key={dish.key}>
                                        <div className="flex items-baseline justify-between gap-3 text-sm">
                                             <span className="truncate font-medium text-ink">
                                                  {dish.name}
                                             </span>
                                             <span className="tabular shrink-0 text-xs text-ink-3">
                                                  {count(dish.quantity)}
                                             </span>
                                        </div>
                                        <div
                                             aria-hidden
                                             className="mt-1.5 h-1.5 rounded-full bg-paper"
                                        >
                                             <div
                                                  className="h-full rounded-full bg-brand-600"
                                                  style={{
                                                       width: `${Math.max(4, (dish.quantity / top) * 100)}%`,
                                                  }}
                                             />
                                        </div>
                                   </li>
                              ))}
                         </ol>
                    )}
               </CardContent>
          </Card>
     )
}

export async function dashboardMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('workspace')
     return { title: m.nav.items.dashboard }
}
