'use client'

import { Check, Sparkles } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import type { SubscriptionsContent } from '@/i18n/messages'
import {
     type LimitedResource,
     PLAN_HIGHLIGHT,
     type PlanPeriod,
     type PlanTier,
} from '@/modules/core'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { SUPPORT } from '@/shared/config/contact'
import { formatDate, formatMoney, interpolate, plural } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import type { PlanInvoiceKind, SelfServePlan } from '../../collections/plan-invoices/constants'
import { priceOf } from '../../logic/billing'
import { choosePlan } from '../actions'
import { useCancelChange } from './cancel-change'
import { BTN_GHOST, BTN_PAY, BTN_PRIMARY } from './ui'

/** One plan × period, as the server priced it (dates as ISO text) */
export type PlanChoiceView = {
     plan: SelfServePlan
     period: PlanPeriod
     quote: {
          kind: PlanInvoiceKind
          amount: number
          listPrice: number
          credit: number
          periodStart: string
          periodEnd: string
     }
     over: { resource: LimitedResource; used: number; limit: number }[]
     /** The next period is already paid with more than this costs (no refunds online) */
     refused: 'prepaidMore' | null
}

/** The next period when a change is booked: paid already, or paid when it starts */
export type NextPlanView = {
     invoiceId: number
     plan: SelfServePlan
     period: PlanPeriod
     paid: boolean
}

/** The landing page's pricing texts this picker reuses (one copy of every plan text) */
export type PricingTexts = {
     billingPeriod: string
     monthly: string
     yearly: string
     yearlyNote: string
     perMonth: string
     custom: string
     /** Per plan: limits line (filled in) and features */
     plans: Record<
          'starter' | 'growth' | 'premium' | 'chain',
          { limits: string; features: string[]; cta: string; badge: string }
     >
     names: Record<'starter' | 'growth' | 'premium' | 'chain', string>
}

/** What a plan gives, ready to show (the page fills in the numbers in the reader's language) */
export type PlanDetails = {
     /** Outlets / tables / staff (with what is used now), menus, menu designs */
     rows: { label: string; value: string; note?: string }[]
     /** Every feature, the lower plans' included */
     features: string[]
}

const DAY = 24 * 60 * 60 * 1000

/**
 * The plan cards (guide p.26) with Monthly / Yearly: each card's button says what choosing it does
 * (Choose, Upgrade, Switch, Renew, or Current plan); a plan smaller than what the restaurant uses
 * is greyed out. Choosing opens a confirmation with the price and when it starts, then creates
 * the invoice (to pay now), or books the change (Switch: paid when it starts). Nothing is locked
 * while a change is booked (decided 2026-12-14, as Stripe / app stores do): its card says "Next
 * plan", another plan replaces it, and the current one says "Keep <plan>" (cancels the change —
 * or, the next period already paid, replaces it for the difference). Chain: talk to sales.
 */
export function PlanPicker({
     choices,
     current,
     pricing,
     details,
     locale,
     next,
}: {
     choices: PlanChoiceView[]
     current: { plan: PlanTier; period: PlanPeriod | null; active: boolean; renewDue: boolean }
     pricing: PricingTexts
     details: Record<SelfServePlan, PlanDetails>
     locale: Locale
     /** A change booked for the next period (paid or not), else null */
     next: NextPlanView | null
}) {
     const { m } = useTranslations('subscriptions')
     const [period, setPeriod] = useState<PlanPeriod>(current.period ?? 'month')
     const [picked, setPicked] = useState<PlanChoiceView | null>(null)
     const money = (n: number) => formatMoney(n, 'USD', { cents: !Number.isInteger(n) })
     const currentName =
          current.plan === 'trial'
               ? m.current.trial
               : pricing.names[current.plan as keyof PricingTexts['names']]
     const { cancel, pending: cancelling } = useCancelChange(currentName)

     const isCurrent = (c: PlanChoiceView) =>
          current.active && c.plan === current.plan && c.period === current.period
     const isNext = (c: PlanChoiceView) =>
          next !== null && c.plan === next.plan && c.period === next.period

     const buttonLabel = (c: PlanChoiceView) => {
          if (isNext(c)) return m.plans.booked
          if (isCurrent(c) && next) return interpolate(m.plans.keep, { plan: currentName })
          if (isCurrent(c)) return current.renewDue ? m.plans.renew : m.plans.current
          return {
               new: m.plans.choose,
               renewal: m.plans.renew,
               upgrade: m.plans.upgrade,
               scheduled: m.plans.switch,
          }[c.quote.kind]
     }

     return (
          <section aria-labelledby="plans-title" id="plans" className="scroll-mt-24 space-y-4">
               <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 id="plans-title" className="text-base font-semibold text-ink">
                         {m.plans.title}
                    </h3>
                    <div
                         role="radiogroup"
                         aria-label={pricing.billingPeriod}
                         className="inline-flex rounded-xl border border-line bg-white p-1"
                    >
                         {(['month', 'year'] as const).map((p) => (
                              <button
                                   key={p}
                                   type="button"
                                   role="radio"
                                   aria-checked={period === p}
                                   onClick={() => setPeriod(p)}
                                   className={cn(
                                        'flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold',
                                        period === p
                                             ? 'bg-brand-700 text-white'
                                             : 'text-ink-2 hover:bg-paper',
                                   )}
                              >
                                   {p === 'month' ? pricing.monthly : pricing.yearly}
                                   {p === 'year' && (
                                        <span
                                             className={cn(
                                                  'rounded-full px-1.5 py-0.5 text-[11px]',
                                                  period === p
                                                       ? 'bg-white/15 text-white'
                                                       : 'bg-saffron-100 text-ink',
                                             )}
                                        >
                                             {pricing.yearlyNote}
                                        </span>
                                   )}
                              </button>
                         ))}
                    </div>
               </div>

               <ul className="grid gap-x-4 gap-y-6 pt-3 sm:grid-cols-2 xl:grid-cols-4">
                    {choices
                         .filter((c) => c.period === period)
                         .map((c) => {
                              const mine = isCurrent(c)
                              const booked = isNext(c)
                              const tooBig = c.over.length > 0
                              const disabled =
                                   tooBig ||
                                   c.refused !== null ||
                                   booked ||
                                   cancelling ||
                                   (mine && !current.renewDue && !next)
                              // "Keep <plan>" with a change booked but not paid: cancels it
                              const choose = () =>
                                   mine && next && !next.paid
                                        ? cancel(next.invoiceId)
                                        : setPicked(c)
                              // Growth: brand green "Most popular" · Premium: gold (as on the landing page)
                              const highlight = PLAN_HIGHLIGHT[c.plan]
                              const gold = highlight === 'premium'
                              const accented = gold || highlight === 'primary' || mine
                              const badge = mine
                                   ? m.plans.current
                                   : booked
                                     ? m.plans.next
                                     : pricing.plans[c.plan].badge
                              return (
                                   <li
                                        key={c.plan}
                                        aria-current={mine || undefined}
                                        data-plan={c.plan}
                                        className={cn(
                                             'relative flex flex-col rounded-2xl border bg-white p-5',
                                             gold
                                                  ? 'border-saffron-500 bg-saffron-50/40 ring-1 ring-saffron-500'
                                                  : accented
                                                    ? 'border-brand-700 ring-1 ring-brand-700'
                                                    : 'border-line',
                                             tooBig && 'opacity-70',
                                        )}
                                   >
                                        {badge && (
                                             <span
                                                  className={cn(
                                                       'absolute -top-3 left-4 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-semibold',
                                                       gold
                                                            ? 'bg-saffron-500 text-ink'
                                                            : 'bg-brand-700 text-white',
                                                  )}
                                             >
                                                  {mine && (
                                                       <Sparkles aria-hidden className="size-3" />
                                                  )}
                                                  {badge}
                                             </span>
                                        )}
                                        <div className="flex items-baseline justify-between gap-2">
                                             <h4 className="text-base font-bold text-ink">
                                                  {pricing.names[c.plan]}
                                             </h4>
                                             <PlanPrice
                                                  plan={c.plan}
                                                  period={c.period}
                                                  pricing={pricing}
                                                  m={m}
                                                  money={money}
                                             />
                                        </div>
                                        <p className="mt-1 text-xs text-ink-3">
                                             {pricing.plans[c.plan].limits}
                                        </p>
                                        <ul className="mt-4 flex-1 space-y-1.5 text-sm text-ink-2">
                                             {pricing.plans[c.plan].features.map((f) => (
                                                  <li key={f} className="flex gap-2">
                                                       <Check
                                                            aria-hidden
                                                            className="mt-0.5 size-4 shrink-0 text-success"
                                                       />
                                                       {f}
                                                  </li>
                                             ))}
                                        </ul>
                                        {tooBig && (
                                             <p className="mt-3 text-xs font-medium text-error">
                                                  {m.plans.tooBig}
                                             </p>
                                        )}
                                        {!tooBig && c.refused === 'prepaidMore' && (
                                             <p className="mt-3 text-xs text-ink-3">
                                                  {m.plans.prepaidMore}
                                             </p>
                                        )}
                                        <button
                                             type="button"
                                             disabled={disabled}
                                             onClick={choose}
                                             aria-label={`${buttonLabel(c)} · ${pricing.names[c.plan]}`}
                                             className={cn(
                                                  'mt-4',
                                                  mine || booked || c.quote.kind === 'scheduled'
                                                       ? BTN_GHOST
                                                       : gold
                                                         ? cn(BTN_PAY, 'h-10')
                                                         : BTN_PRIMARY,
                                                  'w-full',
                                             )}
                                        >
                                             {buttonLabel(c)}
                                        </button>
                                   </li>
                              )
                         })}
                    {/* Chain: a contract with the tok-scan team */}
                    <li className="flex flex-col rounded-2xl border border-line bg-white p-5">
                         <div className="flex items-baseline justify-between gap-2">
                              <h4 className="text-base font-bold text-ink">
                                   {pricing.names.chain}
                              </h4>
                              <span className="text-xl font-bold text-ink">{pricing.custom}</span>
                         </div>
                         <p className="mt-1 text-xs text-ink-3">{pricing.plans.chain.limits}</p>
                         <ul className="mt-4 flex-1 space-y-1.5 text-sm text-ink-2">
                              {pricing.plans.chain.features.map((f) => (
                                   <li key={f} className="flex gap-2">
                                        <Check
                                             aria-hidden
                                             className="mt-0.5 size-4 shrink-0 text-success"
                                        />
                                        {f}
                                   </li>
                              ))}
                         </ul>
                         <a
                              href={SUPPORT.telegram}
                              target="_blank"
                              rel="noreferrer"
                              className={cn('mt-4 w-full', BTN_PRIMARY)}
                         >
                              {pricing.plans.chain.cta}
                         </a>
                    </li>
               </ul>
               <p className="text-xs text-ink-3">{m.plans.note}</p>

               {picked && (
                    <ConfirmPlan
                         choice={picked}
                         name={pricing.names[picked.plan]}
                         periodName={picked.period === 'year' ? pricing.yearly : pricing.monthly}
                         details={details[picked.plan]}
                         currentName={currentName}
                         locale={locale}
                         money={money}
                         onClose={() => setPicked(null)}
                    />
               )}
          </section>
     )
}

/** The plan's list price for the period (yearly: also per month); an upgrade's part-price is in the confirmation */
function PlanPrice({
     plan,
     period,
     pricing,
     m,
     money,
}: {
     plan: SelfServePlan
     period: PlanPeriod
     pricing: PricingTexts
     m: SubscriptionsContent
     money: (n: number) => string
}) {
     const price = priceOf(plan, period)
     return (
          <span className="text-right">
               <span className="text-xl font-bold text-ink">{money(price)}</span>
               <span className="text-xs text-ink-3">
                    {' '}
                    {period === 'year' ? m.plans.perYear : pricing.perMonth}
               </span>
               {period === 'year' && (
                    <span className="block text-[11px] text-ink-3">
                         {interpolate(m.plans.monthlyEquivalent, {
                              amount: money(Math.round((price / 12) * 100) / 100),
                         })}
                    </span>
               )}
          </span>
     )
}

function ConfirmPlan({
     choice,
     name,
     periodName,
     details,
     currentName,
     locale,
     money,
     onClose,
}: {
     choice: PlanChoiceView
     name: string
     /** "Monthly" / "Yearly" */
     periodName: string
     details: PlanDetails
     currentName: string
     locale: Locale
     money: (n: number) => string
     onClose: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.confirm
     const router = useRouter()
     const [pending, start] = useTransition()
     const [over, setOver] = useState(choice.over)
     const q = choice.quote
     const per = m.periods.per[choice.period]
     const date = (iso: string) => formatDate(iso, locale)
     // An upgrade starts when the quote was made (the server's now): the days left until it renews
     const days = Math.max(
          1,
          Math.ceil((new Date(q.periodEnd).getTime() - new Date(q.periodStart).getTime()) / DAY),
     )
     // A booked change: nothing to pay today · replacing a next period already paid: the difference
     const booking = q.kind === 'scheduled' && q.credit === 0
     const replacing = q.kind === 'scheduled' && q.credit > 0
     const explain = interpolate(replacing ? copy.scheduledCredit : copy[q.kind], {
          plan: name,
          per,
          start: date(q.periodStart),
          end: date(q.periodEnd),
          days: plural(locale, days, m.days),
     })

     const create = () =>
          start(async () => {
               const result = await choosePlan({ plan: choice.plan, period: choice.period })
               if (result.ok) {
                    onClose()
                    router.refresh()
                    if (result.booked)
                         toast.success(
                              interpolate(copy.bookedToast, {
                                   plan: name,
                                   date: date(q.periodStart),
                              }),
                         )
                    // The invoice appears on top, ready to pay
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                    return
               }
               if (result.error === 'overLimit' && result.over) setOver(result.over)
               else toast.error(m.errors[result.error])
          })

     return (
          <TokScanModal
               isOpen
               onOpenChange={(open) => !open && onClose()}
               title={interpolate(copy.title, { plan: name, period: periodName })}
               size="md"
          >
               {(close) => (
                    <>
                         <ModalBody className="space-y-4">
                              {over.length > 0 ? (
                                   <div className="space-y-2 rounded-xl bg-error/5 px-4 py-3 text-sm text-ink">
                                        <p className="font-semibold text-error">{copy.overTitle}</p>
                                        <ul className="list-disc space-y-1 pl-5">
                                             {over.map((o) => (
                                                  <li key={o.resource}>
                                                       {interpolate(copy.over[o.resource], {
                                                            used: o.used,
                                                            limit: o.limit,
                                                       })}
                                                  </li>
                                             ))}
                                        </ul>
                                        <p className="text-ink-2">{copy.overHint}</p>
                                   </div>
                              ) : (
                                   <>
                                        <p className="text-sm text-ink-2">{explain}</p>
                                        <dl className="space-y-2 rounded-xl bg-paper px-4 py-3 text-sm">
                                             <div className="flex justify-between gap-3">
                                                  <dt className="text-ink-2">
                                                       {q.kind === 'upgrade'
                                                            ? interpolate(copy.upgradePrice, {
                                                                   plan: name,
                                                              })
                                                            : copy.price}
                                                  </dt>
                                                  <dd className="tabular text-ink">
                                                       {money(q.listPrice)}
                                                  </dd>
                                             </div>
                                             {q.credit > 0 && (
                                                  <div className="flex justify-between gap-3">
                                                       <dt className="text-ink-2">
                                                            {replacing
                                                                 ? copy.prepaid
                                                                 : `${copy.credit} (${currentName})`}
                                                       </dt>
                                                       <dd className="tabular text-success">
                                                            −{money(q.credit)}
                                                       </dd>
                                                  </div>
                                             )}
                                             <div className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
                                                  <dt className="text-ink">
                                                       {booking
                                                            ? interpolate(copy.dueOn, {
                                                                   date: date(q.periodStart),
                                                              })
                                                            : copy.total}
                                                  </dt>
                                                  <dd
                                                       className="tabular text-ink"
                                                       data-testid="plan-total"
                                                  >
                                                       {money(q.amount)}
                                                  </dd>
                                             </div>
                                        </dl>
                                        <PlanIncluded
                                             title={interpolate(copy.included, { plan: name })}
                                             details={details}
                                        />
                                   </>
                              )}
                         </ModalBody>
                         <ModalFooter>
                              <button type="button" onClick={close} className={BTN_GHOST}>
                                   {copy.cancel}
                              </button>
                              {over.length === 0 && (
                                   <button
                                        type="button"
                                        onClick={create}
                                        disabled={pending}
                                        className={BTN_PRIMARY}
                                   >
                                        {pending
                                             ? copy.creating
                                             : booking
                                               ? copy.book
                                               : copy.create}
                                   </button>
                              )}
                         </ModalFooter>
                    </>
               )}
          </TokScanModal>
     )
}

/** "What you get with Growth": the limits (what is used now beside them), then every feature */
function PlanIncluded({ title, details }: { title: string; details: PlanDetails }) {
     return (
          <section aria-label={title} data-testid="plan-included" className="space-y-3">
               <h3 className="text-sm font-semibold text-ink">{title}</h3>
               <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {details.rows.map((row) => (
                         <div key={row.label} className="rounded-xl border border-line px-3 py-2">
                              <dt className="text-xs text-ink-3">{row.label}</dt>
                              <dd className="tabular text-sm font-semibold text-ink">
                                   {row.value}
                              </dd>
                              {row.note && <dd className="text-xs text-ink-3">{row.note}</dd>}
                         </div>
                    ))}
               </dl>
               <ul className="grid gap-1.5 text-sm text-ink-2 sm:grid-cols-2">
                    {details.features.map((feature) => (
                         <li key={feature} className="flex gap-2">
                              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                              {feature}
                         </li>
                    ))}
               </ul>
          </section>
     )
}
