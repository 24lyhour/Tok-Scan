/**
 * Plan & billing rules (decided 2026-12-12) — plain functions, unit-tested:
 * - free trial, or the paid period ran out → a plan starts when paid (1 month / 1 year);
 * - the same plan while paid → renewal, from the day the current period ends;
 * - a bigger plan, same period → upgrade at once, paying only the difference for the days left
 *   (the renewal date stays);
 * - a smaller plan, or monthly ↔ yearly → booked from the day the current period ends;
 * - a plan smaller than what the restaurant already uses is refused (remove outlets first…);
 * - Chain is a contract (talk to sales); nothing is switched off automatically when unpaid.
 * Dates are moments; months and years are counted on Phnom Penh's calendar (UTC+7, no DST).
 */
import {
     PLAN_LIMITS,
     PLAN_PRICES,
     type PlanLimits,
     type PlanPeriod,
     type PlanTier,
     TRIAL_LIMITS,
     YEARLY_MONTHS_CHARGED,
} from '@/modules/core'

import {
     PLAN_INVOICE_PREFIX,
     type PlanInvoiceKind,
     SELF_SERVE_PLANS,
     type SelfServePlan,
} from '../collections/plan-invoices/constants'

/** "Renew" shows this many days before the paid period ends */
export const RENEW_SOON_DAYS = 14
/** The dashboard warns about the free trial ending this many days before */
export const TRIAL_SOON_DAYS = 7

const DAY = 24 * 60 * 60 * 1000
/** Phnom Penh is UTC+7 all year */
const CAMBODIA = 7 * 60 * 60 * 1000

const cents = (value: number) => Math.round(value * 100) / 100

/** The plan's price for one period, in US dollars (yearly: 10 months) */
export function priceOf(plan: SelfServePlan, period: PlanPeriod): number {
     const monthly = PLAN_PRICES[plan] ?? 0
     return period === 'year' ? monthly * YEARLY_MONTHS_CHARGED : monthly
}

/**
 * `times` months or years later, same day and time (31 Jan + 1 month → 28/29 Feb), on Phnom
 * Penh's calendar. Negative `times` goes back.
 */
export function addPeriod(from: Date, period: PlanPeriod, times = 1): Date {
     const local = new Date(from.getTime() + CAMBODIA)
     const day = local.getUTCDate()
     local.setUTCDate(1)
     if (period === 'year') local.setUTCFullYear(local.getUTCFullYear() + times)
     else local.setUTCMonth(local.getUTCMonth() + times)
     const last = new Date(
          Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0),
     ).getUTCDate()
     local.setUTCDate(Math.min(day, last))
     return new Date(local.getTime() - CAMBODIA)
}

/** What the restaurant is on now */
export type Subscription = {
     plan: PlanTier
     period: PlanPeriod | null
     /** The paid plan runs until (null: free trial, or a plan tok-scan set by hand) */
     paidUntil: Date | null
}

/** A paid plan still running */
export const isPaidActive = (s: Subscription, now: Date) =>
     s.plan !== 'trial' && s.paidUntil !== null && s.paidUntil.getTime() > now.getTime()

/** What choosing a plan costs and does */
export type Quote = {
     kind: PlanInvoiceKind
     plan: SelfServePlan
     period: PlanPeriod
     /** The new plan's price for the time it covers (an upgrade: only the days left) */
     listPrice: number
     /** The current plan's unused days, taken off (upgrade only) */
     credit: number
     /** What is charged */
     amount: number
     periodStart: Date
     periodEnd: Date
}

/** The price of `choice` from `current`, at `now` */
export function quotePlan(
     current: Subscription,
     choice: { plan: SelfServePlan; period: PlanPeriod },
     now: Date,
): Quote {
     const full = priceOf(choice.plan, choice.period)
     const base = { plan: choice.plan, period: choice.period, credit: 0 }
     if (!isPaidActive(current, now) || current.plan === 'chain' || !current.period) {
          // Chain or a plan set by hand ends at its date: anything else starts after it
          if (isPaidActive(current, now)) {
               return {
                    ...base,
                    kind: 'scheduled',
                    listPrice: full,
                    amount: full,
                    periodStart: current.paidUntil!,
                    periodEnd: addPeriod(current.paidUntil!, choice.period),
               }
          }
          return {
               ...base,
               kind: 'new',
               listPrice: full,
               amount: full,
               periodStart: now,
               periodEnd: addPeriod(now, choice.period),
          }
     }
     const paidUntil = current.paidUntil!
     const samePeriod = current.period === choice.period
     if (samePeriod && current.plan === choice.plan) {
          return {
               ...base,
               kind: 'renewal',
               listPrice: full,
               amount: full,
               periodStart: paidUntil,
               periodEnd: addPeriod(paidUntil, choice.period),
          }
     }
     const currentPrice = priceOf(current.plan as SelfServePlan, current.period)
     if (samePeriod && full > currentPrice) {
          // The days left of this period, at the new price, less what is already paid for them
          const length = paidUntil.getTime() - addPeriod(paidUntil, current.period, -1).getTime()
          const share = Math.min(1, (paidUntil.getTime() - now.getTime()) / length)
          const listPrice = cents(full * share)
          const credit = cents(currentPrice * share)
          return {
               ...base,
               kind: 'upgrade',
               listPrice,
               credit,
               amount: cents(listPrice - credit),
               periodStart: now,
               periodEnd: paidUntil,
          }
     }
     return {
          ...base,
          kind: 'scheduled',
          listPrice: full,
          amount: full,
          periodStart: paidUntil,
          periodEnd: addPeriod(paidUntil, choice.period),
     }
}

/** What the restaurant uses now, against a plan's limits */
export type Usage = PlanLimits

/** The limits of a plan, or the free trial's */
export const limitsOf = (plan: PlanTier): PlanLimits | null =>
     plan === 'trial' ? TRIAL_LIMITS : PLAN_LIMITS[plan]

/** What the restaurant uses beyond `plan`'s limits (empty: it fits) */
export function overLimits(usage: Usage, plan: SelfServePlan) {
     const limits = PLAN_LIMITS[plan]
     if (!limits) return []
     return (['outlets', 'tables', 'staff'] as const)
          .filter((resource) => usage[resource] > limits[resource])
          .map((resource) => ({ resource, used: usage[resource], limit: limits[resource] }))
}

/** An unpaid invoice as these rules need it */
export type OpenInvoice = {
     kind: PlanInvoiceKind
     plan: SelfServePlan
     period: PlanPeriod
     periodStart: Date
     periodEnd: Date
}

const sameMoment = (a: Date | null, b: Date) => a !== null && a.getTime() === b.getTime()

/**
 * An unpaid invoice no longer fits the restaurant's plan (paid another way, changed by tok-scan,
 * the period ran out) — it is voided, and the owner chooses again.
 */
export function isStale(invoice: OpenInvoice, current: Subscription, now: Date): boolean {
     switch (invoice.kind) {
          case 'new':
               return isPaidActive(current, now)
          case 'renewal':
          case 'scheduled':
               return !sameMoment(current.paidUntil, invoice.periodStart)
          case 'upgrade':
               return (
                    !sameMoment(current.paidUntil, invoice.periodEnd) ||
                    now.getTime() >= invoice.periodEnd.getTime()
               )
     }
}

/**
 * Paid at `now`: the period it really covers, and what the restaurant is on from now
 * (`switchNow` false: a booked change — the daily job switches it when its period starts).
 */
export function afterPayment(current: Subscription, invoice: OpenInvoice, now: Date) {
     switch (invoice.kind) {
          case 'new': {
               const end = addPeriod(now, invoice.period)
               return {
                    periodStart: now,
                    periodEnd: end,
                    switchNow: true,
                    next: { plan: invoice.plan, period: invoice.period, paidUntil: end },
               }
          }
          case 'renewal': {
               // Paid late (overdue): the new period starts now, not in the past
               const from =
                    current.paidUntil && current.paidUntil.getTime() > now.getTime()
                         ? current.paidUntil
                         : now
               const end = addPeriod(from, invoice.period)
               return {
                    periodStart: from,
                    periodEnd: end,
                    switchNow: true,
                    next: { plan: invoice.plan, period: invoice.period, paidUntil: end },
               }
          }
          case 'upgrade':
               return {
                    periodStart: now,
                    periodEnd: invoice.periodEnd,
                    switchNow: true,
                    next: {
                         plan: invoice.plan,
                         period: invoice.period,
                         paidUntil: invoice.periodEnd,
                    },
               }
          case 'scheduled':
               return {
                    periodStart: invoice.periodStart,
                    periodEnd: invoice.periodEnd,
                    switchNow: invoice.periodStart.getTime() <= now.getTime(),
                    next: {
                         plan: invoice.plan,
                         period: invoice.period,
                         paidUntil: invoice.periodEnd,
                    },
               }
     }
}

/** How the plan stands, for the banner and the console */
export type PlanState = 'trial' | 'trialEnded' | 'active' | 'renewSoon' | 'overdue' | 'contract'

export function planState(current: Subscription, trialEndsAt: Date | null, now: Date): PlanState {
     if (current.plan === 'trial') {
          return trialEndsAt && trialEndsAt.getTime() <= now.getTime() ? 'trialEnded' : 'trial'
     }
     // Chain, or a plan tok-scan set by hand without a paid period
     if (!current.paidUntil) return 'contract'
     const left = current.paidUntil.getTime() - now.getTime()
     if (left <= 0) return 'overdue'
     return left <= RENEW_SOON_DAYS * DAY ? 'renewSoon' : 'active'
}

/**
 * A paid plan makes the restaurant active by itself, with no approval by tok-scan: from the free
 * trial or while waiting for approval. Suspended / closed is tok-scan's decision: paying never
 * undoes it.
 */
export const activatesOnPayment = (status: string | null | undefined) =>
     !status || status === 'trial' || status === 'pending_approval'

/** Why the dashboard asks the owner to act on the plan (null: nothing to do) */
export type PlanNoticeKind = 'invoice' | 'trialSoon' | 'trialEnded' | 'renewSoon' | 'overdue'

/**
 * The dashboard notice: an invoice waiting for payment comes first; then a trial ending within
 * TRIAL_SOON_DAYS or ended, a paid plan ending within RENEW_SOON_DAYS or ended. A trial with
 * weeks left, an active plan, a contract or a next period already paid → null (the dashboard
 * stays for the day's service).
 */
export function planNotice(
     current: Subscription,
     trialEndsAt: Date | null,
     invoices: { open: boolean; booked: boolean; autoRenew?: boolean },
     now: Date,
): PlanNoticeKind | null {
     if (invoices.open) return 'invoice'
     // The next period is already paid (a change booked for when this one ends)
     if (invoices.booked) return null
     const state = planState(current, trialEndsAt, now)
     if (state === 'trial') {
          return trialEndsAt && daysUntil(trialEndsAt, now) <= TRIAL_SOON_DAYS ? 'trialSoon' : null
     }
     // Auto-renew charges the saved card itself: nothing to do before the period ends
     if (state === 'renewSoon' && invoices.autoRenew) return null
     return state === 'trialEnded' || state === 'renewSoon' || state === 'overdue' ? state : null
}

/**
 * Auto-renew (ABA Credentials on File, decided 2026-12-12): the saved card is charged from this
 * many days before the paid period ends — one try a day, so a declined card has days to be fixed
 */
export const AUTO_RENEW_LEAD_DAYS = 3
/** Declined this many times in a row → auto-renew stops; the owner pays the open invoice */
export const AUTO_RENEW_MAX_FAILURES = 3
/** At most one try per this long (the daily job; a re-run never charges twice) */
const AUTO_RENEW_RETRY_MS = 20 * 60 * 60 * 1000

/**
 * Can paying this invoice also turn auto-renew on? ABA's subscription charges a FIXED amount every
 * month (it has no yearly schedule): a monthly invoice at the plan's full monthly price — never a
 * yearly plan or an upgrade's part-month difference.
 */
export const canAutoRenew = (invoice: {
     plan: SelfServePlan
     period: PlanPeriod
     amount: number
}) =>
     invoice.period === 'month' && Math.abs(invoice.amount - priceOf(invoice.plan, 'month')) < 0.005

/**
 * Can auto-renew be set up WITHOUT paying now (ABA Link card / Link account)? A self-serve plan,
 * paid monthly and still running: the saved card is then charged its monthly price before the
 * period ends. The plan the card is linked for, and that price — or null.
 */
export function linkableAutoRenew(
     current: Subscription,
     now: Date,
): { plan: SelfServePlan; amount: number } | null {
     const plan = (SELF_SERVE_PLANS as readonly string[]).includes(current.plan)
          ? (current.plan as SelfServePlan)
          : null
     if (!plan || current.period !== 'month' || !isPaidActive(current, now)) return null
     return { plan, amount: priceOf(plan, 'month') }
}

/** A link not finished in this time is given up (ABA's link QR lasts 10 minutes) */
export const AUTO_RENEW_LINK_MINUTES = 15

/** A card / ABA account link still waiting for ABA's token long after it began: abandoned */
export const abandonedLink = (
     row: { status: string; method: string; updatedAt: string },
     now: Date,
) =>
     row.status === 'pending' &&
     row.method !== 'subscription' &&
     now.getTime() - new Date(row.updatedAt).getTime() > AUTO_RENEW_LINK_MINUTES * 60_000

/**
 * What the daily job does with a restaurant's auto-renew: `charge` the saved card now, `wait`, or
 * `stop` it — the plan, the period or the price changed since the card was saved (ABA's amount is
 * fixed: the owner saves the card again with the new plan).
 */
export function autoRenewStep(
     current: Subscription,
     saved: { plan: SelfServePlan; amount: number; lastTriedAt: Date | null },
     now: Date,
): 'charge' | 'wait' | 'stop' {
     if (current.plan !== saved.plan || current.period !== 'month') return 'stop'
     if (Math.abs(priceOf(saved.plan, 'month') - saved.amount) >= 0.005) return 'stop'
     if (!current.paidUntil) return 'wait'
     if (current.paidUntil.getTime() - now.getTime() > AUTO_RENEW_LEAD_DAYS * DAY) return 'wait'
     if (saved.lastTriedAt && now.getTime() - saved.lastTriedAt.getTime() < AUTO_RENEW_RETRY_MS)
          return 'wait'
     return 'charge'
}

/** Whole days from `now` until `date` (0 when it has passed) */
export const daysUntil = (date: Date, now: Date) =>
     Math.max(0, Math.ceil((date.getTime() - now.getTime()) / DAY))

/** The running number after the month's highest invoice ("TS-2612-0007" → 8; none → 1) */
export function nextInvoiceSequence(highest: string | null): number {
     const last = Number(highest?.split('-').at(-1))
     return Number.isInteger(last) && last > 0 ? last + 1 : 1
}

/** "TS-2612-0001": `day` (YYYY-MM-DD, Phnom Penh) gives the year and month */
export const planInvoiceNumber = (day: string, sequence: number) =>
     `${PLAN_INVOICE_PREFIX}-${day.slice(2, 4)}${day.slice(5, 7)}-${String(sequence).padStart(4, '0')}`
