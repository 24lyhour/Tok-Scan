/**
 * Plan & billing rules (decided 2026-12-12) — plain functions, unit-tested:
 * - free trial, or the paid period ran out → a plan starts when paid (1 month / 1 year);
 * - the same plan while paid → renewal, from the day the current period ends;
 * - a bigger plan, same period → upgrade at once, paying only the difference for the days left
 *   (the renewal date stays);
 * - a smaller plan, or monthly ↔ yearly → booked from the day the current period ends, and NOT
 *   charged now (decided 2026-12-14, as Stripe / app stores do): paid when it starts — by
 *   auto-renew, or by the owner in its last RENEW_SOON_DAYS — and changed or cancelled until then;
 * - a next period already paid (an older booked change) counts as credit: another plan for it costs
 *   only the difference; a cheaper one is refused (no refunds online);
 * - a plan smaller than what the restaurant already uses is refused (remove outlets first…);
 * - Chain is a contract (talk to sales). Unpaid after a paid period: PLAN_GRACE_DAYS of warning,
 *   then locked until it pays; the free trial locks the moment it ends (core → planLockOf).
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

/** The next period, already paid (a booked change paid before this rule): its plan and amount */
export type Prepaid = { plan: SelfServePlan; period: PlanPeriod; amount: number }

/**
 * The price of `choice` from `current`, at `now`. `prepaid`: the next period is already paid —
 * choosing for that period (anything but an upgrade now) replaces it, the paid amount as credit.
 */
export function quotePlan(
     current: Subscription,
     choice: { plan: SelfServePlan; period: PlanPeriod },
     now: Date,
     prepaid: Prepaid | null = null,
): Quote {
     const quote = baseQuote(current, choice, now)
     if (!prepaid || (quote.kind !== 'renewal' && quote.kind !== 'scheduled')) return quote
     return {
          ...quote,
          kind: 'scheduled',
          credit: prepaid.amount,
          amount: Math.max(0, cents(quote.listPrice - prepaid.amount)),
     }
}

/** The next period is already paid with more than this choice costs: refused (no refunds online) */
export const prepaidTooMuch = (quote: Pick<Quote, 'kind' | 'credit' | 'listPrice'>) =>
     quote.kind === 'scheduled' && quote.credit - quote.listPrice > 0.005

function baseQuote(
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
          case 'scheduled': {
               // Paid after its start (the plan ran out meanwhile): its period starts now
               const late = invoice.periodStart.getTime() < now.getTime()
               const end = late ? addPeriod(now, invoice.period) : invoice.periodEnd
               return {
                    periodStart: late ? now : invoice.periodStart,
                    periodEnd: end,
                    switchNow: invoice.periodStart.getTime() <= now.getTime(),
                    next: { plan: invoice.plan, period: invoice.period, paidUntil: end },
               }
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
/**
 * After a decline, the card is tried again this many days later — then the next gap, and so on
 * (decided 2026-12-14, like Stripe's retries): first try 3 days before the end, then 2 days before,
 * on the last day, and on the grace period's last day. The owner is emailed after each decline.
 */
export const AUTO_RENEW_RETRY_DAYS = [1, 2, 2] as const
/** Declined this many times in a row → auto-renew stops; the owner pays the open invoice */
export const AUTO_RENEW_MAX_FAILURES = AUTO_RENEW_RETRY_DAYS.length + 1
/** The daily job runs at about the same hour: a gap of N days is due a few hours early */
const RETRY_SLACK_MS = 4 * 60 * 60 * 1000

/** Days until the next try after `failures` declines in a row (1 before any decline) */
const retryDays = (failures: number) =>
     failures > 0 ? (AUTO_RENEW_RETRY_DAYS[failures - 1] ?? 1) : 1

/**
 * When the card is tried again after a decline (shown to the owner and in the email) — null when
 * it wasn't declined, or auto-renew stopped (declined AUTO_RENEW_MAX_FAILURES times)
 */
export function nextAutoRenewTry(saved: {
     failures?: number | null
     lastTriedAt: Date | null
}): Date | null {
     const failures = saved.failures ?? 0
     if (!saved.lastTriedAt || failures === 0 || failures >= AUTO_RENEW_MAX_FAILURES) return null
     return new Date(saved.lastTriedAt.getTime() + retryDays(failures) * DAY)
}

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
 * Can auto-renew be set up WITHOUT paying now (ABA Link card / Link account)? A paid plan still
 * running whose next period is a self-serve monthly plan — this one again, or the booked change
 * (`next`): the saved card is then charged its monthly price before the period ends. The plan the
 * card is linked for, and that price — or null.
 */
export function linkableAutoRenew(
     current: Subscription,
     now: Date,
     next: NextPlan | null = null,
): { plan: SelfServePlan; amount: number } | null {
     if (!isPaidActive(current, now)) return null
     const target = renewalTarget(current, next)
     if (!target || target.period !== 'month') return null
     return { plan: target.plan, amount: target.amount }
}

/** The plan of the next period, when one is booked (paid or not) */
export type NextPlan = { plan: SelfServePlan; period: PlanPeriod }

/** What the next period costs at list price: the booked change, else this plan again (or null) */
export type ChargeTarget = NextPlan & { amount: number }

export function renewalTarget(current: Subscription, next: NextPlan | null): ChargeTarget | null {
     const target =
          next ??
          ((SELF_SERVE_PLANS as readonly string[]).includes(current.plan) && current.period
               ? { plan: current.plan as SelfServePlan, period: current.period }
               : null)
     return target ? { ...target, amount: priceOf(target.plan, target.period) } : null
}

/**
 * Can the saved card pay `target`? Auto-renew is monthly. A card / ABA account LINKED without
 * paying (ABA's flexible amount, MITU_FLEX) follows the plan; one saved with a payment (ABA's fixed
 * monthly amount, MITR_FIX) pays only its own plan at its own price.
 * 'fixed': saved with a payment for another plan / price · 'yearly' · 'none': no self-serve plan.
 */
export function autoRenewCovers(
     saved: { method: string; plan: SelfServePlan; amount: number },
     target: ChargeTarget | null,
): 'ok' | 'fixed' | 'yearly' | 'none' {
     if (!target) return 'none'
     if (target.period !== 'month') return 'yearly'
     if (
          saved.method === 'subscription' &&
          (saved.plan !== target.plan || Math.abs(saved.amount - target.amount) >= 0.005)
     )
          return 'fixed'
     return 'ok'
}

/**
 * A booked change not paid yet (`scheduled`, no credit): paid when it starts, so it is asked for
 * only in its last RENEW_SOON_DAYS. Any other unpaid invoice is to pay now.
 */
export const isBookedChange = (invoice: { kind: PlanInvoiceKind; credit?: number | null }) =>
     invoice.kind === 'scheduled' && !(invoice.credit && invoice.credit > 0)

export const dueToPay = (
     invoice: { kind: PlanInvoiceKind; credit?: number | null; periodStart: Date },
     now: Date,
) =>
     !isBookedChange(invoice) ||
     invoice.periodStart.getTime() - now.getTime() <= RENEW_SOON_DAYS * DAY

/**
 * How long a link may wait for ABA's token before tok-scan stops waiting (decided 2026-12-14):
 * ABA's card page takes a minute or two with the 3-D Secure code; ABA's link QR lasts 10 minutes.
 * ABA can also refuse at once on its own page (e.g. "Service is not enable", code 32) and never
 * call back — the owner then sees "not saved" instead of waiting forever.
 */
export const AUTO_RENEW_LINK_MINUTES = { linkCard: 5, linkAccount: 11 } as const

/** A card / ABA account link still waiting for ABA's token after its time: given up */
export const abandonedLink = (
     row: { status: string; method: string; updatedAt: string },
     now: Date,
) =>
     row.status === 'pending' &&
     (row.method === 'linkCard' || row.method === 'linkAccount') &&
     now.getTime() - new Date(row.updatedAt).getTime() >
          AUTO_RENEW_LINK_MINUTES[row.method] * 60_000

/**
 * What the daily job does with a restaurant's auto-renew: `charge` the saved card now for `target`
 * (the next period: the booked change, else this plan again), `wait`, or `stop` it — the card
 * can't pay the next period (autoRenewCovers: a yearly plan, or a card saved with a payment for
 * another plan / price: the owner links it again for the new plan).
 */
export function autoRenewStep(
     current: Subscription,
     target: ChargeTarget | null,
     saved: {
          method: string
          plan: SelfServePlan
          amount: number
          lastTriedAt: Date | null
          /** Declines in a row: the next try waits AUTO_RENEW_RETRY_DAYS */
          failures?: number | null
     },
     now: Date,
): 'charge' | 'wait' | 'stop' {
     if (autoRenewCovers(saved, target) !== 'ok') return 'stop'
     if (!current.paidUntil) return 'wait'
     if (current.paidUntil.getTime() - now.getTime() > AUTO_RENEW_LEAD_DAYS * DAY) return 'wait'
     // At most one try a day (a re-run never charges twice); after a decline, the retry's gap
     const gap = retryDays(saved.failures ?? 0) * DAY - RETRY_SLACK_MS
     if (saved.lastTriedAt && now.getTime() - saved.lastTriedAt.getTime() < gap) return 'wait'
     return 'charge'
}

/** "Charged soon" email: sent this many days before the paid period ends (the first try is 3 days before) */
export const AUTO_RENEW_REMIND_DAYS = 7
/** "Card expires" warning (email and Plan & billing): a saved card or account expiring within this many days */
export const CARD_EXPIRY_WARN_DAYS = 30
/**
 * The last "card expires" email (decided 2026-12-14): this many days before, when the card first
 * warned about is still the one saved — an owner who missed the first one hears again before
 * the renewal is declined
 */
export const CARD_EXPIRY_FINAL_DAYS = 3
/** ABA: an ABA account token expires 90 days after it was linked, renewed or last charged */
const ABA_ACCOUNT_TOKEN_DAYS = 90

const dateOf = (value: string | null | undefined) => (value ? new Date(value) : null)

/** What the reminders read of an auto-renew (plan-autopay) */
export type ReminderRow = {
     status: string
     cardType?: string | null
     expiresAt?: string | null
     lastChargedAt?: string | null
     remindedFor?: string | null
     expiryWarnedFor?: string | null
     expiryFinalWarnedFor?: string | null
     expiredWarnedFor?: string | null
}

/**
 * When the saved card / ABA account stops working, or null when ABA didn't say. An ABA account's
 * date moves on with each charge (90 days after the last one), so the saved date alone would warn
 * too early for an account that is charged every month.
 */
export function tokenExpiry(row: ReminderRow): Date | null {
     const saved = dateOf(row.expiresAt)
     if (row.cardType !== 'ABA ACCOUNT' || !row.lastChargedAt) return saved
     const fromCharge = new Date(
          new Date(row.lastChargedAt).getTime() + ABA_ACCOUNT_TOKEN_DAYS * DAY,
     )
     return saved && saved > fromCharge ? saved : fromCharge
}

/** The token's expiry when it is within CARD_EXPIRY_WARN_DAYS (or already past), else null */
export function expiresSoon(row: ReminderRow, now: Date): Date | null {
     const at = tokenExpiry(row)
     return at && at.getTime() - now.getTime() <= CARD_EXPIRY_WARN_DAYS * DAY ? at : null
}

/** The saved card / ABA account has expired (its date has passed): its expiry, else null */
export function tokenExpired(row: ReminderRow, now: Date): Date | null {
     const at = tokenExpiry(row)
     return at && at.getTime() <= now.getTime() ? at : null
}

/** A "card expires" email due: the expiry date, and whether it is the last reminder */
export type ExpiryNotice = { at: Date; final: boolean }

/**
 * Which reminder emails an auto-renew needs today (the daily job), each once: "charged soon" once
 * per paid period (within AUTO_RENEW_REMIND_DAYS of its end); "card expires" once per expiry date
 * within CARD_EXPIRY_WARN_DAYS, then a last time within CARD_EXPIRY_FINAL_DAYS (one email only
 * when the first is already that late); "card expired" once its date has passed (decided
 * 2026-12-14) — then nothing else: a card that can't pay is never "charged soon". Only while
 * auto-renew is on. A new card has another expiry date: warned again from the start.
 */
export function remindersDue(
     row: ReminderRow,
     paidUntil: Date | null,
     now: Date,
): { upcoming: Date | null; expiring: ExpiryNotice | null; expired: Date | null } {
     const none = { upcoming: null, expiring: null, expired: null }
     if (row.status !== 'active') return none
     const gone = tokenExpired(row, now)
     if (gone) {
          return sameMoment(dateOf(row.expiredWarnedFor), gone) ? none : { ...none, expired: gone }
     }
     const left = paidUntil ? paidUntil.getTime() - now.getTime() : -1
     const upcoming =
          paidUntil &&
          left > 0 &&
          left <= AUTO_RENEW_REMIND_DAYS * DAY &&
          !sameMoment(dateOf(row.remindedFor), paidUntil)
               ? paidUntil
               : null
     return { upcoming, expiring: expiryNoticeDue(row, now), expired: null }
}

/** Only for a card not expired yet (remindersDue checks) */
function expiryNoticeDue(row: ReminderRow, now: Date): ExpiryNotice | null {
     const at = expiresSoon(row, now)
     if (!at) return null
     const lastDays = at.getTime() - now.getTime() <= CARD_EXPIRY_FINAL_DAYS * DAY
     if (!sameMoment(dateOf(row.expiryWarnedFor), at)) return { at, final: lastDays }
     if (lastDays && !sameMoment(dateOf(row.expiryFinalWarnedFor), at)) return { at, final: true }
     return null
}

/** "Visa •••• 4242", or null before ABA says */
export const cardLabel = (row: { cardType?: string | null; last4?: string | null }) =>
     row.last4 ? `${row.cardType ?? ''} •••• ${row.last4}`.trim() : null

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
