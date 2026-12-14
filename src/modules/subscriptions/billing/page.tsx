import { FileText } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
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
import { cardLabel, isPaidActive, priceOf } from '../logic/billing'
import { AutoRenew } from './components/auto-renew'
import { CancelChange } from './components/cancel-change'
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

/** Spaces that never break a line ("Jan 24, 2027" stays whole) */
const keepTogether = (text: string) => text.replace(/ /g, '\u00a0')

/**
 * /settings/billing — Plan & billing (guide p.26): how the plan stands (green bar), the invoice
 * to pay now, the current plan (with a booked change and "Cancel change"), usage against its
 * limits, billing history, and the plans (monthly / yearly) to choose, upgrade, switch or renew —
 * never locked while a change is booked. Paid with tok-scan's own ABA account, or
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

     const autoRenewOn = data.autopay?.status === 'active'
     const until = current.paidUntil ? date(current.paidUntil) : ''
     const { next } = data
     const periodName = (period: 'month' | 'year') =>
          period === 'year' ? landing.yearly : landing.monthly
     // A change booked: say what comes next (paid already, or paid when it starts), never "renews"
     const bookedText = next
          ? interpolate(next.paid ? m.banner.bookedNext : m.banner.bookedChange, {
                 plan: planName,
                 date: until,
                 next: PLAN_NAMES[next.plan],
                 period: m.receipt.periods[next.period],
            })
          : null
     const bannerText = {
          trial: data.trialEndsAt ? interpolate(m.banner.trial, { days }) : m.banner.trialNoEnd,
          trialEnded: m.banner.trialEnded,
          active:
               bookedText ??
               interpolate(autoRenewOn ? m.banner.activeAuto : m.banner.active, {
                    plan: planName,
                    date: until,
               }),
          renewSoon:
               bookedText ??
               interpolate(m.banner.renewSoon, {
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
     const bannerAction =
          data.open || next || (autoRenewOn && state === 'renewSoon')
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
     const overNow = usageRows.some((u) => u.limit !== null && u.used > u.limit)
     // "Outlets 1 · Tables 15 · Staff seats 5"
     const limitsText = (limits: { outlets: number; tables: number; staff: number }) =>
          (['outlets', 'tables', 'staff'] as const)
               .map((r) => `${m.usage[r]} ${n(limits[r])}`)
               .join(' · ')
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
                              methods={data.methods}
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
                              card={cardLabel(data.autopay)}
                              // What the next charge pays: the booked plan when the card can
                              amount={formatMoney(data.autopay.charges.amount, 'USD', {
                                   cents: true,
                              })}
                              plan={PLAN_NAMES[data.autopay.charges.plan]}
                              until={data.autopay.renewsOn ? date(data.autopay.renewsOn) : null}
                              lastError={data.autopay.lastError}
                              stoppedExpired={data.autopay.stopped === 'expired'}
                              retry={
                                   data.autopay.retry
                                        ? interpolate(m.autoRenew.retrying, {
                                               date: data.autopay.retry.triedOn
                                                    ? date(data.autopay.retry.triedOn)
                                                    : '',
                                               error:
                                                    data.autopay.lastError ?? m.autoRenew.noReason,
                                               card:
                                                    cardLabel(data.autopay) ??
                                                    m.autoRenew.savedCard,
                                               next: data.autopay.retry.nextTry
                                                    ? date(data.autopay.retry.nextTry)
                                                    : '',
                                          })
                                        : null
                              }
                              expiresOn={
                                   data.autopay.expiresOn ? date(data.autopay.expiresOn) : null
                              }
                              expired={data.autopay.expired}
                              warning={
                                   next && data.autopay.cantPay === 'fixed'
                                        ? interpolate(m.autoRenew.cantFollow, {
                                               card:
                                                    cardLabel(data.autopay) ??
                                                    m.autoRenew.savedCard,
                                               plan: PLAN_NAMES[data.autopay.plan],
                                               amount: formatMoney(data.autopay.amount, 'USD', {
                                                    cents: true,
                                               }),
                                               next: PLAN_NAMES[next.plan],
                                          })
                                        : next && data.autopay.cantPay === 'yearly'
                                          ? interpolate(m.autoRenew.yearlyNext, {
                                                 next: PLAN_NAMES[next.plan],
                                            })
                                          : null
                              }
                         />
                    )}

                    {data.linkOffer && data.abaReady && (
                         <SetUpAutoRenew
                              link={data.link}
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
                                   {next && (
                                        <div
                                             data-testid="booked-change"
                                             className="space-y-2 rounded-xl bg-brand-50 px-3 py-2 text-xs text-ink"
                                        >
                                             <p>
                                                  {interpolate(
                                                       next.paid
                                                            ? m.current.booked
                                                            : m.current.bookedDue,
                                                       {
                                                            plan: PLAN_NAMES[next.plan],
                                                            period: periodName(next.period),
                                                            date: date(next.periodStart),
                                                            amount: money(next.amount),
                                                       },
                                                  )}
                                             </p>
                                             {/* A smaller plan: its limits apply already (core limitsNow) */}
                                             {next.limits && (
                                                  <p data-testid="booked-limits">
                                                       {interpolate(m.current.bookedLimits, {
                                                            plan: PLAN_NAMES[next.plan],
                                                            limits: limitsText(next.limits),
                                                       })}
                                                       {!next.paid &&
                                                            ` ${m.current.bookedLimitsCancel}`}
                                                  </p>
                                             )}
                                             {next.over.length > 0 && (
                                                  <div
                                                       data-testid="booked-over"
                                                       className="space-y-0.5 font-medium text-error"
                                                  >
                                                       <p>
                                                            {interpolate(m.current.bookedOver, {
                                                                 plan: PLAN_NAMES[next.plan],
                                                                 date: date(next.periodStart),
                                                            })}
                                                       </p>
                                                       <ul className="list-disc ps-4">
                                                            {next.over.map((o) => (
                                                                 <li key={o.resource}>
                                                                      {interpolate(
                                                                           m.confirm.over[
                                                                                o.resource
                                                                           ],
                                                                           {
                                                                                used: n(o.used),
                                                                                limit: n(o.limit),
                                                                           },
                                                                      )}
                                                                 </li>
                                                            ))}
                                                       </ul>
                                                  </div>
                                             )}
                                             {/* Nothing charged yet: cancel any time before it starts */}
                                             {!next.paid && (
                                                  <CancelChange
                                                       invoiceId={next.invoiceId}
                                                       currentPlan={planName}
                                                  />
                                             )}
                                        </div>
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
                                                            u.limit !== null && u.used > u.limit
                                                                 ? 'bg-error'
                                                                 : u.limit !== null &&
                                                                     u.used >= u.limit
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
                              {/* More than the plan allows (data from before a change, or set by tok-scan) */}
                              {overNow && (
                                   <p
                                        data-testid="plan-usage-over"
                                        className="mt-3 text-sm font-medium text-error"
                                   >
                                        {m.usage.over}
                                   </p>
                              )}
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
                                             cell: (r) => (
                                                  <span>
                                                       <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                                            <span className="font-mono text-xs font-semibold whitespace-nowrap text-ink">
                                                                 {r.number}
                                                            </span>
                                                            {r.status === 'paid' && (
                                                                 <Link
                                                                      href={APP_ROUTES.planReceipt(
                                                                           r.number,
                                                                      )}
                                                                      aria-label={interpolate(
                                                                           m.history.receiptOf,
                                                                           { number: r.number },
                                                                      )}
                                                                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                                                                 >
                                                                      <FileText
                                                                           aria-hidden
                                                                           className="size-3.5"
                                                                      />
                                                                      {m.history.receipt}
                                                                 </Link>
                                                            )}
                                                       </span>
                                                       <span className="block text-xs text-ink-3">
                                                            {interpolate(m.history.covers, {
                                                                 plan: PLAN_NAMES[r.plan],
                                                                 // Each date stays on one line
                                                                 start: keepTogether(
                                                                      date(r.periodStart),
                                                                 ),
                                                                 end: keepTogether(
                                                                      date(r.periodEnd),
                                                                 ),
                                                            })}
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
                         next={
                              next
                                   ? {
                                          invoiceId: next.invoiceId,
                                          plan: next.plan,
                                          period: next.period,
                                          paid: next.paid,
                                     }
                                   : null
                         }
                    />
               </div>
          </TranslationsProvider>
     )
}
