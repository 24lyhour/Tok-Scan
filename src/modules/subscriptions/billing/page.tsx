import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import {
     MENU_LIMITS,
     MENU_TEMPLATE_ACCESS,
     PLAN_LIMITS,
     PLAN_NAMES,
     PLAN_PRICES,
     type PlanId,
} from '@/modules/core'
import { SettingsHeader } from '@/modules/settings'
import { getOrgContext } from '@/modules/tenancy'
import { TableCard, TokScanTable } from '@/shared/components/tok-scan-table'
import { ReportCard } from '@/shared/components/ui/report-card'
import { StatusPill } from '@/shared/components/ui/status-pill'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDate, formatMoney, interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { SELF_SERVE_PLANS, type SelfServePlan } from '../collections/plan-invoices/constants'
import { isPaidActive, priceOf } from '../logic/billing'
import { AutoRenew } from './components/auto-renew'
import { CardSuccess } from './components/card-success'
import { SetUpAutoRenew } from './components/set-up-auto-renew'
import { OpenInvoice } from './components/open-invoice'
import { type PlanDetails, PlanPicker, type PricingTexts } from './components/plan-picker'
import { PlanBanner } from '../notice/plan-banner'
import { loadBilling } from './data'

export async function billingMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('subscriptions')
     return { title: m.meta.title }
}

const PLAN_IDS: PlanId[] = ['starter', 'growth', 'premium', 'chain']

/**
 * /settings/billing — Plan & billing (guide p.26): how the plan stands (green bar), the invoice
 * waiting for payment, the current plan, usage against its limits, billing history, and the plans
 * (monthly / yearly) to choose, upgrade, switch or renew. Paid with tok-scan's own ABA account, or
 * by transfer that tok-scan marks paid. Owner / admins in their own browser only.
 */
export async function BillingPage() {
     const { payload, organization, user, canSetUp, staffMode } = await getOrgContext()
     if (staffMode || !canSetUp) redirect(APP_ROUTES.settingsProfile)
     const { m, locale } = await getTranslations('subscriptions')
     const landing = (await getTranslations('landing', locale)).m.pricing
     const data = await loadBilling(payload, organization)
     const now = new Date()

     const date = (value: string | Date) => formatDate(value, locale)
     const money = (n: number) => formatMoney(n, 'USD', { cents: !Number.isInteger(n) })
     const n = (value: number) => localizeDigits(value, locale)
     const { current, state } = data
     const planName = current.plan === 'trial' ? m.current.trial : PLAN_NAMES[current.plan]
     const days = data.daysLeft === null ? '' : plural(locale, data.daysLeft, m.days)

     // The landing page's pricing texts, limits filled in from core/plans.ts (one copy)
     const pricing: PricingTexts = {
          billingPeriod: landing.billingPeriod,
          monthly: landing.monthly,
          yearly: landing.yearly,
          yearlyNote: landing.yearlyNote,
          perMonth: landing.perMonth,
          custom: landing.custom,
          names: PLAN_NAMES,
          plans: Object.fromEntries(
               PLAN_IDS.map((id) => {
                    const limits = PLAN_LIMITS[id]
                    const text = landing.plans[id]
                    return [
                         id,
                         {
                              limits: limits
                                   ? interpolate(text.limits, {
                                          outlets: n(limits.outlets),
                                          tables: n(limits.tables),
                                          staff: n(limits.staff),
                                     })
                                   : text.limits,
                              features: [...text.features],
                              cta: text.cta,
                              badge: text.badge,
                         },
                    ]
               }),
          ) as PricingTexts['plans'],
     }

     // What each plan gives, for its confirmation: limits next to what is used now, menus,
     // designs, and every feature (each plan's list starts with "Everything in <the one below>":
     // that line is replaced by the plan below's own features)
     const details = Object.fromEntries(
          SELF_SERVE_PLANS.map((plan, index) => {
               const limits = PLAN_LIMITS[plan]!
               const menus = MENU_LIMITS[plan]
               const features = SELF_SERVE_PLANS.slice(0, index + 1).flatMap((p, i) =>
                    i === 0 ? landing.plans[p].features : landing.plans[p].features.slice(1),
               )
               return [
                    plan,
                    {
                         rows: [
                              ...(['outlets', 'tables', 'staff'] as const).map((resource) => ({
                                   label: m.usage[resource],
                                   value: n(limits[resource]),
                                   note: interpolate(m.confirm.youUse, {
                                        used: n(data.usage[resource]),
                                   }),
                              })),
                              {
                                   label: m.confirm.menus,
                                   value:
                                        menus === null
                                             ? m.confirm.unlimited
                                             : interpolate(m.confirm.upTo, { count: n(menus) }),
                              },
                              {
                                   label: m.confirm.designs,
                                   value:
                                        MENU_TEMPLATE_ACCESS[plan] === 'all'
                                             ? m.confirm.designsAll
                                             : m.confirm.designsFree,
                              },
                         ],
                         features,
                    },
               ]
          }),
     ) as Record<SelfServePlan, PlanDetails>

     const bannerText = {
          trial: data.trialEndsAt ? interpolate(m.banner.trial, { days }) : m.banner.trialNoEnd,
          trialEnded: m.banner.trialEnded,
          active: interpolate(m.banner.active, {
               plan: planName,
               date: current.paidUntil ? date(current.paidUntil) : '',
          }),
          renewSoon: interpolate(m.banner.renewSoon, {
               plan: planName,
               date: current.paidUntil ? date(current.paidUntil) : '',
          }),
          overdue: interpolate(m.banner.overdue, {
               plan: planName,
               date: current.paidUntil ? date(current.paidUntil) : '',
          }),
          contract: interpolate(m.banner.contract, { plan: planName }),
     }[state]
     const renewDue = state === 'renewSoon' || state === 'overdue'
     const autoRenewOn = data.autopay?.status === 'active'
     const bannerAction =
          data.open || data.booked || (autoRenewOn && state === 'renewSoon')
               ? null
               : state === 'trial' || state === 'trialEnded'
                 ? m.banner.choose
                 : renewDue
                   ? interpolate(m.banner.renew, { plan: planName })
                   : null
     const warn = state === 'trialEnded' || state === 'overdue'

     const usageRows = (['outlets', 'tables', 'staff'] as const).map((resource) => ({
          resource,
          used: data.usage[resource],
          limit: data.limits?.[resource] ?? null,
     }))
     // Chain (a contract) has no list price
     const monthly = current.plan !== 'trial' ? PLAN_PRICES[current.plan] : null

     return (
          <TranslationsProvider namespaces={['subscriptions']}>
               <div className="mx-auto max-w-6xl space-y-5">
                    <SettingsHeader active="billing" title={m.meta.title} subtitle={m.intro} />

                    {/* How the plan stands (guide p.26: the green bar) */}
                    <PlanBanner
                         text={bannerText}
                         warn={warn}
                         action={bannerAction ? { label: bannerAction, href: '#plans' } : null}
                    />

                    {data.open && (
                         <OpenInvoice
                              invoice={{
                                   id: data.open.id,
                                   number: data.open.number,
                                   amount: data.open.amount,
                              }}
                              what={[
                                   PLAN_NAMES[data.open.plan],
                                   data.open.period === 'year' ? landing.yearly : landing.monthly,
                                   m.kinds[data.open.kind],
                                   data.open.number,
                              ].join(' · ')}
                              covers={interpolate(m.open.covers, {
                                   start: date(data.open.periodStart),
                                   end: date(data.open.periodEnd),
                              })}
                              abaReady={data.abaReady}
                              bankTransfer={data.bankTransfer}
                              autoRenewOffered={data.autoRenewOffered}
                              holder={user?.name ?? ''}
                         />
                    )}

                    <CardSuccess />

                    {data.autopay && (
                         <AutoRenew
                              status={data.autopay.status}
                              method={data.autopay.method}
                              card={
                                   data.autopay.last4
                                        ? `${data.autopay.cardType ?? ''} •••• ${data.autopay.last4}`.trim()
                                        : null
                              }
                              amount={formatMoney(data.autopay.amount, 'USD', { cents: true })}
                              plan={PLAN_NAMES[data.autopay.plan]}
                              until={current.paidUntil ? date(current.paidUntil) : null}
                              lastError={data.autopay.lastError}
                         />
                    )}

                    {data.linkOffer && data.abaReady && (
                         <SetUpAutoRenew
                              plan={PLAN_NAMES[data.linkOffer.plan]}
                              amount={formatMoney(data.linkOffer.amount, 'USD', { cents: true })}
                              holder={user?.name ?? ''}
                         />
                    )}

                    <div className="grid items-start gap-4 lg:grid-cols-3">
                         {/* Current plan */}
                         <ReportCard
                              title={m.current.label}
                              action={
                                   <StatusPill
                                        tone={
                                             warn
                                                  ? 'error'
                                                  : state === 'trial' || state === 'renewSoon'
                                                    ? 'warning'
                                                    : 'success'
                                        }
                                   >
                                        {m.current.state[state]}
                                   </StatusPill>
                              }
                         >
                              <div className="space-y-2" data-testid="current-plan">
                                   <p className="flex flex-wrap items-baseline gap-x-2">
                                        <span className="text-2xl font-bold text-ink">
                                             {planName}
                                        </span>
                                        {monthly !== null && current.period && (
                                             <span className="text-sm text-ink-3">
                                                  {interpolate(m.current.price, {
                                                       price: money(
                                                            priceOf(
                                                                 current.plan as SelfServePlan,
                                                                 current.period,
                                                            ),
                                                       ),
                                                       per: m.periods.per[current.period],
                                                  })}
                                             </span>
                                        )}
                                   </p>
                                   <p className="text-sm text-ink-2">
                                        {current.plan === 'trial'
                                             ? data.trialEndsAt
                                                  ? interpolate(m.current.trialEnds, {
                                                         date: date(data.trialEndsAt),
                                                    })
                                                  : m.current.free
                                             : current.paidUntil
                                               ? interpolate(m.current.paidUntil, {
                                                      date: date(current.paidUntil),
                                                 })
                                               : m.current.contract}
                                   </p>
                                   {data.booked && (
                                        <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-ink">
                                             {interpolate(m.current.booked, {
                                                  plan: PLAN_NAMES[data.booked.plan],
                                                  period:
                                                       data.booked.period === 'year'
                                                            ? landing.yearly
                                                            : landing.monthly,
                                                  date: date(data.booked.periodStart),
                                             })}
                                        </p>
                                   )}
                              </div>
                         </ReportCard>

                         {/* Usage against the plan's limits */}
                         <ReportCard title={m.usage.title}>
                              <ul className="space-y-3" data-testid="plan-usage">
                                   {usageRows.map((u) => (
                                        <li key={u.resource} className="space-y-1">
                                             <p className="flex justify-between text-sm">
                                                  <span className="text-ink-2">
                                                       {m.usage[u.resource]}
                                                  </span>
                                                  <span className="tabular font-semibold text-ink">
                                                       {n(u.used)}
                                                       <span className="font-normal text-ink-3">
                                                            {' / '}
                                                            {u.limit === null
                                                                 ? m.usage.noLimit
                                                                 : n(u.limit)}
                                                       </span>
                                                  </span>
                                             </p>
                                             <div
                                                  aria-hidden
                                                  className="h-2 overflow-hidden rounded-full bg-line"
                                             >
                                                  <div
                                                       className={cn(
                                                            'h-full rounded-full',
                                                            u.limit !== null && u.used >= u.limit
                                                                 ? 'bg-saffron-500'
                                                                 : 'bg-brand-600',
                                                       )}
                                                       style={{
                                                            width: `${u.limit ? Math.min(100, (u.used / u.limit) * 100) : 8}%`,
                                                       }}
                                                  />
                                             </div>
                                        </li>
                                   ))}
                              </ul>
                         </ReportCard>

                         {/* Billing history */}
                         <TableCard className="lg:row-span-1">
                              <h3 className="px-4 pt-4 pb-2 text-base font-semibold text-ink">
                                   {m.history.title}
                              </h3>
                              <TokScanTable
                                   caption={m.history.caption}
                                   minWidth="20rem"
                                   paged={false}
                                   rows={data.history}
                                   rowKey={(r) => r.id}
                                   empty={m.history.empty}
                                   columns={[
                                        {
                                             id: 'number',
                                             header: m.history.columns.number,
                                             className: 'whitespace-nowrap',
                                             cell: (r) => (
                                                  <span>
                                                       <span className="block font-mono text-xs font-semibold text-ink">
                                                            {r.number}
                                                       </span>
                                                       <span className="block text-xs text-ink-3">
                                                            {PLAN_NAMES[r.plan]} ·{' '}
                                                            {date(r.periodStart)}
                                                       </span>
                                                  </span>
                                             ),
                                        },
                                        {
                                             id: 'amount',
                                             header: m.history.columns.amount,
                                             align: 'right',
                                             className: 'whitespace-nowrap font-semibold text-ink',
                                             cell: (r) => money(r.amount),
                                        },
                                        {
                                             id: 'status',
                                             header: m.history.columns.status,
                                             cell: (r) => (
                                                  <StatusPill
                                                       tone={
                                                            r.status === 'paid'
                                                                 ? 'success'
                                                                 : r.status === 'unpaid'
                                                                   ? 'warning'
                                                                   : 'neutral'
                                                       }
                                                  >
                                                       {m.history.status[r.status]}
                                                  </StatusPill>
                                             ),
                                        },
                                   ]}
                              />
                         </TableCard>
                    </div>

                    <PlanPicker
                         choices={data.choices.map((c) => ({
                              ...c,
                              quote: {
                                   ...c.quote,
                                   periodStart: c.quote.periodStart.toISOString(),
                                   periodEnd: c.quote.periodEnd.toISOString(),
                              },
                         }))}
                         current={{
                              plan: current.plan,
                              period: current.period,
                              active: isPaidActive(current, now),
                              renewDue,
                         }}
                         pricing={pricing}
                         details={details}
                         locale={locale}
                         locked={data.booked !== null}
                    />
               </div>
          </TranslationsProvider>
     )
}
