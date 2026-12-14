import { describe, expect, it } from 'vitest'

import {
     abandonedLink,
     activatesOnPayment,
     addPeriod,
     afterPayment,
     AUTO_RENEW_MAX_FAILURES,
     autoRenewCovers,
     autoRenewStep,
     canAutoRenew,
     cardLabel,
     daysUntil,
     dueToPay,
     expiresSoon,
     isBookedChange,
     isStale,
     linkableAutoRenew,
     nextAutoRenewTry,
     nextInvoiceSequence,
     type NextPlan,
     overLimits,
     planInvoiceNumber,
     planNotice,
     planState,
     prepaidTooMuch,
     priceOf,
     quotePlan,
     remindersDue,
     renewalTarget,
     type Subscription,
     tokenExpired,
     tokenExpiry,
} from './billing'

/** A moment in Phnom Penh */
const pp = (text: string) => new Date(`${text}+07:00`)

const trial: Subscription = { plan: 'trial', period: null, paidUntil: null }
const growthMonthly: Subscription = {
     plan: 'growth',
     period: 'month',
     paidUntil: pp('2026-12-31T10:00:00'),
}

describe('priceOf', () => {
     it('monthly, and yearly = 10 months', () => {
          expect(priceOf('growth', 'month')).toBe(49)
          expect(priceOf('growth', 'year')).toBe(490)
          expect(priceOf('starter', 'year')).toBe(190)
     })
})

describe('addPeriod', () => {
     it('next month, same day and time on Phnom Penh’s calendar', () => {
          expect(addPeriod(pp('2026-12-12T09:30:00'), 'month')).toEqual(pp('2027-01-12T09:30:00'))
          // 1 Feb 03:00 in Phnom Penh is still 31 Jan in UTC: the month is Phnom Penh's
          expect(addPeriod(pp('2027-02-01T03:00:00'), 'month')).toEqual(pp('2027-03-01T03:00:00'))
     })
     it('a short month keeps its last day; years; going back', () => {
          expect(addPeriod(pp('2027-01-31T08:00:00'), 'month')).toEqual(pp('2027-02-28T08:00:00'))
          expect(addPeriod(pp('2028-02-29T08:00:00'), 'year')).toEqual(pp('2029-02-28T08:00:00'))
          expect(addPeriod(pp('2026-12-31T10:00:00'), 'month', -1)).toEqual(
               pp('2026-11-30T10:00:00'),
          )
     })
})

describe('quotePlan', () => {
     const now = pp('2026-12-12T10:00:00')

     it('from the free trial: starts now, full price', () => {
          const q = quotePlan(trial, { plan: 'growth', period: 'year' }, now)
          expect(q).toMatchObject({ kind: 'new', amount: 490, credit: 0 })
          expect(q.periodStart).toEqual(now)
          expect(q.periodEnd).toEqual(pp('2027-12-12T10:00:00'))
     })

     it('the paid period ran out: starts again now', () => {
          const expired = { ...growthMonthly, paidUntil: pp('2026-12-01T10:00:00') }
          expect(quotePlan(expired, { plan: 'growth', period: 'month' }, now).kind).toBe('new')
     })

     it('the same plan while paid: renewal from the end of this period', () => {
          const q = quotePlan(growthMonthly, { plan: 'growth', period: 'month' }, now)
          expect(q).toMatchObject({ kind: 'renewal', amount: 49 })
          expect(q.periodStart).toEqual(growthMonthly.paidUntil)
          expect(q.periodEnd).toEqual(pp('2027-01-31T10:00:00'))
     })

     it('upgrade: now, only the difference for the days left, same renewal date', () => {
          // 30 Nov → 31 Dec is 31 days; 19 left at 12 Dec 10:00
          const q = quotePlan(growthMonthly, { plan: 'premium', period: 'month' }, now)
          expect(q.kind).toBe('upgrade')
          expect(q.listPrice).toBe(Math.round(((89 * 19) / 31) * 100) / 100)
          expect(q.credit).toBe(Math.round(((49 * 19) / 31) * 100) / 100)
          expect(q.amount).toBe(Math.round((q.listPrice - q.credit) * 100) / 100)
          expect(q.periodStart).toEqual(now)
          expect(q.periodEnd).toEqual(growthMonthly.paidUntil)
     })

     it('smaller plan, or monthly ↔ yearly: booked from the end of this period, full price', () => {
          const down = quotePlan(growthMonthly, { plan: 'starter', period: 'month' }, now)
          expect(down).toMatchObject({ kind: 'scheduled', amount: 19 })
          expect(down.periodStart).toEqual(growthMonthly.paidUntil)
          const yearly = quotePlan(growthMonthly, { plan: 'growth', period: 'year' }, now)
          expect(yearly).toMatchObject({ kind: 'scheduled', amount: 490 })
          expect(yearly.periodEnd).toEqual(pp('2027-12-31T10:00:00'))
     })

     it('a plan tok-scan set by hand (Chain, no period): anything starts after its date', () => {
          const chain: Subscription = {
               plan: 'chain',
               period: null,
               paidUntil: pp('2027-01-01T00:00:00'),
          }
          const q = quotePlan(chain, { plan: 'premium', period: 'month' }, now)
          expect(q.kind).toBe('scheduled')
          expect(q.periodStart).toEqual(chain.paidUntil)
     })
})

describe('overLimits', () => {
     it('lists what is beyond the plan', () => {
          expect(overLimits({ outlets: 3, tables: 20, staff: 4 }, 'starter')).toEqual([
               { resource: 'outlets', used: 3, limit: 1 },
               { resource: 'tables', used: 20, limit: 15 },
          ])
          expect(overLimits({ outlets: 1, tables: 15, staff: 5 }, 'starter')).toEqual([])
     })
})

describe('isStale', () => {
     const now = pp('2026-12-12T10:00:00')
     const open = (kind: 'new' | 'renewal' | 'upgrade' | 'scheduled') => ({
          kind,
          plan: 'premium' as const,
          period: 'month' as const,
          periodStart: kind === 'upgrade' ? now : growthMonthly.paidUntil!,
          periodEnd: growthMonthly.paidUntil!,
     })

     it('a new plan: once another one is paid', () => {
          expect(isStale(open('new'), trial, now)).toBe(false)
          expect(isStale(open('new'), growthMonthly, now)).toBe(true)
     })
     it('renewal / booked change: when the paid-until date moved', () => {
          expect(isStale(open('renewal'), growthMonthly, now)).toBe(false)
          const moved = { ...growthMonthly, paidUntil: pp('2027-01-31T10:00:00') }
          expect(isStale(open('scheduled'), moved, now)).toBe(true)
     })
     it('upgrade: when the period ran out or moved', () => {
          expect(isStale(open('upgrade'), growthMonthly, now)).toBe(false)
          expect(isStale(open('upgrade'), growthMonthly, pp('2027-01-01T00:00:00'))).toBe(true)
     })
})

describe('afterPayment', () => {
     const now = pp('2026-12-12T10:00:00')

     it('new: the period starts when paid', () => {
          const q = quotePlan(
               trial,
               { plan: 'starter', period: 'month' },
               pp('2026-12-01T00:00:00'),
          )
          const paid = afterPayment(trial, q, now)
          expect(paid.switchNow).toBe(true)
          expect(paid.periodStart).toEqual(now)
          expect(paid.next).toEqual({
               plan: 'starter',
               period: 'month',
               paidUntil: pp('2027-01-12T10:00:00'),
          })
     })

     it('renewal: continues from the end of the period — or from now when paid late', () => {
          const q = quotePlan(growthMonthly, { plan: 'growth', period: 'month' }, now)
          expect(afterPayment(growthMonthly, q, now).next.paidUntil).toEqual(
               pp('2027-01-31T10:00:00'),
          )
          const late = pp('2027-01-05T09:00:00')
          expect(afterPayment(growthMonthly, q, late).next.paidUntil).toEqual(
               pp('2027-02-05T09:00:00'),
          )
     })

     it('upgrade: the bigger plan now, same paid-until date', () => {
          const q = quotePlan(growthMonthly, { plan: 'premium', period: 'month' }, now)
          const paid = afterPayment(growthMonthly, q, now)
          expect(paid.switchNow).toBe(true)
          expect(paid.next).toEqual({
               plan: 'premium',
               period: 'month',
               paidUntil: growthMonthly.paidUntil,
          })
     })

     it('a booked change waits for its start', () => {
          const q = quotePlan(growthMonthly, { plan: 'starter', period: 'month' }, now)
          expect(afterPayment(growthMonthly, q, now).switchNow).toBe(false)
          expect(afterPayment(growthMonthly, q, pp('2026-12-31T10:00:00')).switchNow).toBe(true)
     })
})

describe('planState', () => {
     const now = pp('2026-12-12T10:00:00')
     it('trial, trial ended, contract, active, renew soon, overdue', () => {
          expect(planState(trial, pp('2026-12-20T00:00:00'), now)).toBe('trial')
          expect(planState(trial, pp('2026-12-01T00:00:00'), now)).toBe('trialEnded')
          expect(planState({ plan: 'chain', period: null, paidUntil: null }, null, now)).toBe(
               'contract',
          )
          const at = (paidUntil: string) => ({ ...growthMonthly, paidUntil: pp(paidUntil) })
          expect(planState(at('2027-02-01T00:00:00'), null, now)).toBe('active')
          expect(planState(at('2026-12-20T00:00:00'), null, now)).toBe('renewSoon')
          expect(planState(at('2026-12-10T00:00:00'), null, now)).toBe('overdue')
     })
})

describe('small helpers', () => {
     it('days until, invoice numbers', () => {
          expect(daysUntil(pp('2026-12-14T10:00:00'), pp('2026-12-12T10:00:00'))).toBe(2)
          expect(daysUntil(pp('2026-12-01T00:00:00'), pp('2026-12-12T10:00:00'))).toBe(0)
          expect(planInvoiceNumber('2026-12-12', 7)).toBe('TS-2612-0007')
     })
})

describe('planNotice', () => {
     const now = pp('2026-12-12T10:00:00')
     const none = { open: false, booked: false }
     it('an invoice waiting for payment comes first', () => {
          expect(planNotice(growthMonthly, null, { open: true, booked: false }, now)).toBe(
               'invoice',
          )
     })
     it('the trial: only in its last week, and once it has ended', () => {
          expect(planNotice(trial, pp('2026-12-30T00:00:00'), none, now)).toBeNull()
          expect(planNotice(trial, pp('2026-12-14T00:00:00'), none, now)).toBe('trialSoon')
          expect(planNotice(trial, pp('2026-12-10T00:00:00'), none, now)).toBe('trialEnded')
          expect(planNotice(trial, null, none, now)).toBeNull()
     })
     it('a paid plan: only when it ends soon or has ended', () => {
          const until = (text: string): Subscription => ({ ...growthMonthly, paidUntil: pp(text) })
          expect(planNotice(until('2027-01-20T00:00:00'), null, none, now)).toBeNull()
          expect(planNotice(until('2026-12-20T00:00:00'), null, none, now)).toBe('renewSoon')
          expect(planNotice(until('2026-12-01T00:00:00'), null, none, now)).toBe('overdue')
     })
     it('nothing when the next period is already paid', () => {
          const soon: Subscription = { ...growthMonthly, paidUntil: pp('2026-12-20T00:00:00') }
          expect(planNotice(soon, null, { open: false, booked: true }, now)).toBeNull()
     })
     it('a contract (Chain, or set by tok-scan) never warns', () => {
          const chain: Subscription = { plan: 'chain', period: null, paidUntil: null }
          expect(planNotice(chain, null, none, now)).toBeNull()
     })
})

describe('activatesOnPayment', () => {
     it('paying activates a trial or a restaurant waiting for approval — no approval needed', () => {
          expect(activatesOnPayment('trial')).toBe(true)
          expect(activatesOnPayment('pending_approval')).toBe(true)
          expect(activatesOnPayment(null)).toBe(true)
     })
     it('never undoes tok-scan suspending or closing it; active stays active', () => {
          expect(activatesOnPayment('suspended')).toBe(false)
          expect(activatesOnPayment('closed')).toBe(false)
          expect(activatesOnPayment('active')).toBe(false)
     })
})

describe('nextInvoiceSequence', () => {
     it('follows the highest number, even with gaps (a deleted invoice)', () => {
          expect(nextInvoiceSequence(null)).toBe(1)
          expect(nextInvoiceSequence('TS-2612-0006')).toBe(7)
          expect(nextInvoiceSequence('TS-2612-0099')).toBe(100)
     })
})

describe('planNotice with auto-renew', () => {
     it('no "renew soon" while the saved card renews it — but still "overdue"', () => {
          const now = pp('2026-12-12T10:00:00')
          const soon: Subscription = { ...growthMonthly, paidUntil: pp('2026-12-20T00:00:00') }
          const gone: Subscription = { ...growthMonthly, paidUntil: pp('2026-12-01T00:00:00') }
          const auto = { open: false, booked: false, autoRenew: true }
          expect(planNotice(soon, null, auto, now)).toBeNull()
          expect(planNotice(gone, null, auto, now)).toBe('overdue')
     })
})

describe('canAutoRenew', () => {
     it('a monthly invoice at the full monthly price only', () => {
          expect(canAutoRenew({ plan: 'growth', period: 'month', amount: 49 })).toBe(true)
          expect(canAutoRenew({ plan: 'growth', period: 'year', amount: 490 })).toBe(false)
          // An upgrade pays only the difference for the days left: not ABA's fixed amount
          expect(canAutoRenew({ plan: 'premium', period: 'month', amount: 31.5 })).toBe(false)
     })
})

describe('linkableAutoRenew', () => {
     const now = pp('2026-12-20T10:00:00')
     it('a running monthly self-serve plan, at its monthly price', () => {
          expect(linkableAutoRenew(growthMonthly, now)).toEqual({ plan: 'growth', amount: 49 })
     })
     it('never yearly, ended, trial or Chain', () => {
          expect(linkableAutoRenew({ ...growthMonthly, period: 'year' }, now)).toBeNull()
          expect(
               linkableAutoRenew({ ...growthMonthly, paidUntil: pp('2026-12-01T10:00:00') }, now),
          ).toBeNull()
          expect(
               linkableAutoRenew({ plan: 'trial', period: null, paidUntil: null }, now),
          ).toBeNull()
          expect(linkableAutoRenew({ ...growthMonthly, plan: 'chain' }, now)).toBeNull()
     })
})

describe('abandonedLink', () => {
     const now = new Date('2026-12-12T12:00:00Z')
     const card = { status: 'pending', method: 'linkCard', updatedAt: '2026-12-12T11:57:00Z' }
     const account = { ...card, method: 'linkAccount' }
     it('a card link is given up after 5 minutes', () => {
          expect(abandonedLink(card, now)).toBe(false)
          expect(abandonedLink({ ...card, updatedAt: '2026-12-12T11:54:00Z' }, now)).toBe(true)
     })
     it('an ABA account link after 11 minutes (its QR lasts 10)', () => {
          expect(abandonedLink({ ...account, updatedAt: '2026-12-12T11:50:00Z' }, now)).toBe(false)
          expect(abandonedLink({ ...account, updatedAt: '2026-12-12T11:48:00Z' }, now)).toBe(true)
     })
     it('never a card saved with a payment, nor one already saved', () => {
          const old = '2026-12-12T11:00:00Z'
          expect(abandonedLink({ ...card, method: 'subscription', updatedAt: old }, now)).toBe(
               false,
          )
          expect(abandonedLink({ ...card, status: 'active', updatedAt: old }, now)).toBe(false)
     })
})

describe('autoRenewStep', () => {
     // A card saved with a payment (ABA's fixed monthly amount)
     const saved: {
          method: string
          plan: 'growth'
          amount: number
          lastTriedAt: Date | null
          failures?: number
     } = { method: 'subscription', plan: 'growth', amount: 49, lastTriedAt: null }
     const linked = { ...saved, method: 'linkCard' }
     const until = (text: string): Subscription => ({ ...growthMonthly, paidUntil: pp(text) })
     const step = (
          current: Subscription,
          card: typeof saved,
          now: Date,
          next: NextPlan | null = null,
     ) => autoRenewStep(current, renewalTarget(current, next), card, now)
     it('charges from 3 days before the period ends, not earlier', () => {
          expect(step(until('2026-12-31T10:00:00'), saved, pp('2026-12-27T10:00:00'))).toBe('wait')
          expect(step(until('2026-12-31T10:00:00'), saved, pp('2026-12-28T10:00:00'))).toBe(
               'charge',
          )
          // Ran out already (the job missed a day): still charged
          expect(step(until('2026-12-31T10:00:00'), saved, pp('2027-01-02T10:00:00'))).toBe(
               'charge',
          )
     })
     it('one try a day', () => {
          const tried = { ...saved, lastTriedAt: pp('2026-12-28T00:10:00') }
          expect(step(until('2026-12-31T10:00:00'), tried, pp('2026-12-28T09:00:00'))).toBe('wait')
          expect(step(until('2026-12-31T10:00:00'), tried, pp('2026-12-29T00:10:00'))).toBe(
               'charge',
          )
     })
     it('declined: tried again 1, then 2, then 2 days later — 4 tries, into the grace period', () => {
          // Growth ends 31 Dec 10:00; the daily job runs at 00:10
          const plan = until('2026-12-31T10:00:00')
          const declined = (failures: number, at: string) => ({
               ...saved,
               failures,
               lastTriedAt: pp(at),
          })
          // 1st try 28 Dec declined → again on the 29th
          expect(step(plan, declined(1, '2026-12-28T00:10:00'), pp('2026-12-29T00:10:00'))).toBe(
               'charge',
          )
          // 2nd (29th) declined → not on the 30th, on the 31st (the last day)
          const twice = declined(2, '2026-12-29T00:10:00')
          expect(step(plan, twice, pp('2026-12-30T00:10:00'))).toBe('wait')
          expect(step(plan, twice, pp('2026-12-31T00:10:00'))).toBe('charge')
          // 3rd (31st) declined → the grace period's last day, 2 Jan
          const thrice = declined(3, '2026-12-31T00:10:00')
          expect(step(plan, thrice, pp('2027-01-01T00:10:00'))).toBe('wait')
          expect(step(plan, thrice, pp('2027-01-02T00:10:00'))).toBe('charge')
          expect(AUTO_RENEW_MAX_FAILURES).toBe(4)
     })
     it('the next try shown to the owner; none before a decline or once stopped', () => {
          const at = pp('2026-12-29T00:10:00')
          expect(nextAutoRenewTry({ failures: 0, lastTriedAt: at })).toBeNull()
          expect(nextAutoRenewTry({ failures: 1, lastTriedAt: at })).toEqual(
               pp('2026-12-30T00:10:00'),
          )
          expect(nextAutoRenewTry({ failures: 2, lastTriedAt: at })).toEqual(
               pp('2026-12-31T00:10:00'),
          )
          expect(nextAutoRenewTry({ failures: 3, lastTriedAt: at })).toEqual(
               pp('2026-12-31T00:10:00'),
          )
          expect(nextAutoRenewTry({ failures: 4, lastTriedAt: at })).toBeNull()
          expect(nextAutoRenewTry({ failures: 1, lastTriedAt: null })).toBeNull()
     })
     it('a card saved with a payment stops when the plan, the period or the price changed', () => {
          const now = pp('2026-12-30T10:00:00')
          expect(step({ ...growthMonthly, plan: 'premium' }, saved, now)).toBe('stop')
          expect(step({ ...growthMonthly, period: 'year' }, saved, now)).toBe('stop')
          expect(step(growthMonthly, { ...saved, amount: 39 }, now)).toBe('stop')
          // A booked change to another plan: its fixed amount can't pay it
          expect(step(growthMonthly, saved, now, { plan: 'starter', period: 'month' })).toBe('stop')
     })
     it('a linked card follows the plan: the booked change, or a plan changed since', () => {
          const now = pp('2026-12-30T10:00:00')
          expect(step(growthMonthly, linked, now, { plan: 'starter', period: 'month' })).toBe(
               'charge',
          )
          expect(step({ ...growthMonthly, plan: 'premium' }, linked, now)).toBe('charge')
          // Auto-renew is monthly: never a yearly plan
          expect(step(growthMonthly, linked, now, { plan: 'growth', period: 'year' })).toBe('stop')
     })
})

describe('booked changes (decided 2026-12-14: booked now, paid when they start)', () => {
     const now = pp('2026-12-12T10:00:00')
     it('a smaller plan is booked with nothing to pay today; asked for in its last 14 days', () => {
          const q = quotePlan(growthMonthly, { plan: 'starter', period: 'month' }, now)
          expect(isBookedChange(q)).toBe(true)
          // Growth ends 31 Dec: 19 days away → not yet; from 17 Dec → to pay
          expect(dueToPay(q, now)).toBe(false)
          expect(dueToPay(q, pp('2026-12-17T10:00:00'))).toBe(true)
          // Any other invoice is to pay now
          const up = quotePlan(growthMonthly, { plan: 'premium', period: 'month' }, now)
          expect(isBookedChange(up)).toBe(false)
          expect(dueToPay(up, now)).toBe(true)
     })
     it('paid after its start (the plan ran out meanwhile): its period starts then', () => {
          const q = quotePlan(growthMonthly, { plan: 'starter', period: 'month' }, now)
          const late = pp('2027-01-05T09:00:00')
          const paid = afterPayment(growthMonthly, q, late)
          expect(paid.switchNow).toBe(true)
          expect(paid.periodStart).toEqual(late)
          expect(paid.next.paidUntil).toEqual(pp('2027-02-05T09:00:00'))
     })
     it('a next period already paid is credit: another plan costs only the difference', () => {
          const prepaid = { plan: 'starter' as const, period: 'month' as const, amount: 19 }
          const keep = quotePlan(growthMonthly, { plan: 'growth', period: 'month' }, now, prepaid)
          expect(keep).toMatchObject({ kind: 'scheduled', listPrice: 49, credit: 19, amount: 30 })
          expect(keep.periodStart).toEqual(growthMonthly.paidUntil)
          expect(isBookedChange(keep)).toBe(false)
          expect(prepaidTooMuch(keep)).toBe(false)
          // Cheaper than what was paid: refused (no refunds online)
          const big = { plan: 'premium' as const, period: 'month' as const, amount: 89 }
          const down = quotePlan(growthMonthly, { plan: 'starter', period: 'month' }, now, big)
          expect(prepaidTooMuch(down)).toBe(true)
          expect(down.amount).toBe(0)
          // An upgrade now is not for the next period: no credit
          const up = quotePlan(growthMonthly, { plan: 'premium', period: 'month' }, now, prepaid)
          expect(up).toMatchObject({ kind: 'upgrade', credit: expect.any(Number) })
          expect(prepaidTooMuch(up)).toBe(false)
     })
     it('what auto-renew pays next, and whether the saved card can', () => {
          expect(renewalTarget(growthMonthly, null)).toEqual({
               plan: 'growth',
               period: 'month',
               amount: 49,
          })
          const starter = renewalTarget(growthMonthly, { plan: 'starter', period: 'month' })
          expect(starter).toEqual({ plan: 'starter', period: 'month', amount: 19 })
          expect(renewalTarget(trial, null)).toBeNull()
          const fixed = { method: 'subscription', plan: 'growth' as const, amount: 49 }
          expect(autoRenewCovers(fixed, renewalTarget(growthMonthly, null))).toBe('ok')
          expect(autoRenewCovers(fixed, starter)).toBe('fixed')
          expect(autoRenewCovers({ ...fixed, method: 'linkAccount' }, starter)).toBe('ok')
          expect(
               autoRenewCovers(
                    { ...fixed, method: 'linkAccount' },
                    renewalTarget(growthMonthly, { plan: 'growth', period: 'year' }),
               ),
          ).toBe('yearly')
          expect(autoRenewCovers(fixed, null)).toBe('none')
     })
     it('auto-renew can be linked for the booked plan (monthly only)', () => {
          expect(
               linkableAutoRenew(growthMonthly, now, { plan: 'starter', period: 'month' }),
          ).toEqual({ plan: 'starter', amount: 19 })
          expect(
               linkableAutoRenew(growthMonthly, now, { plan: 'growth', period: 'year' }),
          ).toBeNull()
          // A yearly plan whose booked change is monthly: linkable for it
          expect(
               linkableAutoRenew({ ...growthMonthly, period: 'year' }, now, {
                    plan: 'growth',
                    period: 'month',
               }),
          ).toEqual({ plan: 'growth', amount: 49 })
     })
})

describe('auto-renew reminders', () => {
     const until = pp('2026-12-31T10:00:00')
     const on = {
          status: 'active',
          cardType: 'Visa',
          expiresAt: pp('2028-05-31T00:00:00').toISOString(),
     }

     it('"charged soon": from 7 days before the period ends, once per period', () => {
          expect(remindersDue(on, until, pp('2026-12-24T09:00:00')).upcoming).toBeNull()
          expect(remindersDue(on, until, pp('2026-12-24T11:00:00')).upcoming).toEqual(until)
          const sent = { ...on, remindedFor: until.toISOString() }
          expect(remindersDue(sent, until, pp('2026-12-25T11:00:00')).upcoming).toBeNull()
          // The next period: reminded again
          const next = pp('2027-01-31T10:00:00')
          expect(remindersDue(sent, next, pp('2027-01-25T10:00:00')).upcoming).toEqual(next)
          // Ran out already, or auto-renew not on: nothing
          expect(remindersDue(on, until, pp('2027-01-01T10:00:00')).upcoming).toBeNull()
          expect(
               remindersDue({ ...on, status: 'failed' }, until, pp('2026-12-26T10:00:00')),
          ).toEqual({
               upcoming: null,
               expiring: null,
               expired: null,
          })
     })

     it('"card expires": within 30 days of the expiry, once per expiry date', () => {
          const card = { ...on, expiresAt: pp('2027-01-31T00:00:00').toISOString() }
          expect(remindersDue(card, until, pp('2026-12-20T00:00:00')).expiring).toBeNull()
          const due = remindersDue(card, until, pp('2027-01-02T00:00:00')).expiring
          expect(due).toEqual({ at: pp('2027-01-31T00:00:00'), final: false })
          const warned = { ...card, expiryWarnedFor: due!.at.toISOString() }
          expect(remindersDue(warned, until, pp('2027-01-03T00:00:00')).expiring).toBeNull()
          // A new card (another expiry): warned again when its time comes
          expect(expiresSoon({ ...card, expiresAt: null }, pp('2027-01-02T00:00:00'))).toBeNull()
     })

     it('"card expires", the last time: 3 days before, once — still the same card', () => {
          const at = pp('2027-01-31T00:00:00')
          const warned = { ...on, expiresAt: at.toISOString(), expiryWarnedFor: at.toISOString() }
          expect(remindersDue(warned, until, pp('2027-01-27T23:00:00')).expiring).toBeNull()
          expect(remindersDue(warned, until, pp('2027-01-28T00:00:00')).expiring).toEqual({
               at,
               final: true,
          })
          const sent = { ...warned, expiryFinalWarnedFor: at.toISOString() }
          expect(remindersDue(sent, until, pp('2027-01-29T00:00:00')).expiring).toBeNull()
          // Expired already: no "expires on" any more (the declined charge says it)
          expect(remindersDue(warned, until, pp('2027-02-01T00:00:00')).expiring).toBeNull()
          // A new card with a later date: the first reminder again, in its own time
          const renewed = { ...sent, expiresAt: pp('2029-01-31T00:00:00').toISOString() }
          expect(remindersDue(renewed, until, pp('2027-01-29T00:00:00')).expiring).toBeNull()
     })

     it('"card expired": once its date has passed, once — and never "charged soon" with it', () => {
          const at = pp('2026-12-28T00:00:00')
          const card = {
               ...on,
               expiresAt: at.toISOString(),
               expiryWarnedFor: at.toISOString(),
               expiryFinalWarnedFor: at.toISOString(),
          }
          // Not yet: the last reminder was sent, nothing more
          expect(remindersDue(card, until, pp('2026-12-27T23:00:00')).expired).toBeNull()
          // Passed: "expired", and no "renews on" though the period ends within a week
          expect(remindersDue(card, until, pp('2026-12-28T00:00:00'))).toEqual({
               upcoming: null,
               expiring: null,
               expired: at,
          })
          const told = { ...card, expiredWarnedFor: at.toISOString() }
          expect(remindersDue(told, until, pp('2026-12-29T00:00:00'))).toEqual({
               upcoming: null,
               expiring: null,
               expired: null,
          })
          // Never warned before (the job was down): "expired", not "expires on" a past date
          const late = { ...on, expiresAt: at.toISOString() }
          expect(remindersDue(late, until, pp('2026-12-30T00:00:00'))).toMatchObject({
               expiring: null,
               expired: at,
          })
          expect(tokenExpired(late, pp('2026-12-27T00:00:00'))).toBeNull()
     })

     it('"card expires" first seen in the last 3 days: one email, counted as the last', () => {
          const card = { ...on, expiresAt: pp('2027-01-31T00:00:00').toISOString() }
          expect(remindersDue(card, until, pp('2027-01-29T00:00:00')).expiring).toEqual({
               at: pp('2027-01-31T00:00:00'),
               final: true,
          })
     })

     it('an ABA account: 90 days after its last charge, not the date saved when it was linked', () => {
          const account = {
               status: 'active',
               cardType: 'ABA ACCOUNT',
               expiresAt: pp('2027-03-01T00:00:00').toISOString(),
               lastChargedAt: pp('2027-02-28T00:00:00').toISOString(),
          }
          expect(tokenExpiry(account)).toEqual(pp('2027-05-29T00:00:00'))
          expect(expiresSoon(account, pp('2027-02-28T12:00:00'))).toBeNull()
          // Never charged yet: the date ABA gave
          expect(tokenExpiry({ ...account, lastChargedAt: null })).toEqual(
               pp('2027-03-01T00:00:00'),
          )
          // A card's date never moves
          expect(tokenExpiry({ ...account, cardType: 'Visa' })).toEqual(pp('2027-03-01T00:00:00'))
     })

     it('the card as the owner reads it', () => {
          expect(cardLabel({ cardType: 'Visa', last4: '4242' })).toBe('Visa •••• 4242')
          expect(cardLabel({ cardType: null, last4: '4242' })).toBe('•••• 4242')
          expect(cardLabel({ cardType: 'Visa', last4: null })).toBeNull()
     })
})
