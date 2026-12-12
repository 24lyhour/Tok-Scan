import { describe, expect, it } from 'vitest'

import {
     activatesOnPayment,
     autoRenewStep,
     abandonedLink,
     canAutoRenew,
     linkableAutoRenew,
     addPeriod,
     afterPayment,
     daysUntil,
     isStale,
     nextInvoiceSequence,
     overLimits,
     planInvoiceNumber,
     planNotice,
     planState,
     priceOf,
     quotePlan,
     type Subscription,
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
     const row = { status: 'pending', method: 'linkAccount', updatedAt: '2026-12-12T11:50:00Z' }
     it('a link still waiting after 15 minutes is given up — never a card saved with a payment', () => {
          expect(abandonedLink(row, now)).toBe(false)
          expect(abandonedLink({ ...row, updatedAt: '2026-12-12T11:40:00Z' }, now)).toBe(true)
          expect(
               abandonedLink(
                    { ...row, method: 'subscription', updatedAt: '2026-12-12T11:00:00Z' },
                    now,
               ),
          ).toBe(false)
          expect(
               abandonedLink({ ...row, status: 'active', updatedAt: '2026-12-12T11:00:00Z' }, now),
          ).toBe(false)
     })
})

describe('autoRenewStep', () => {
     const saved = { plan: 'growth' as const, amount: 49, lastTriedAt: null }
     const until = (text: string): Subscription => ({ ...growthMonthly, paidUntil: pp(text) })
     it('charges from 3 days before the period ends, not earlier', () => {
          expect(
               autoRenewStep(until('2026-12-31T10:00:00'), saved, pp('2026-12-27T10:00:00')),
          ).toBe('wait')
          expect(
               autoRenewStep(until('2026-12-31T10:00:00'), saved, pp('2026-12-28T10:00:00')),
          ).toBe('charge')
          // Ran out already (the job missed a day): still charged
          expect(
               autoRenewStep(until('2026-12-31T10:00:00'), saved, pp('2027-01-02T10:00:00')),
          ).toBe('charge')
     })
     it('one try a day', () => {
          const tried = { ...saved, lastTriedAt: pp('2026-12-28T00:10:00') }
          expect(
               autoRenewStep(until('2026-12-31T10:00:00'), tried, pp('2026-12-28T09:00:00')),
          ).toBe('wait')
          expect(
               autoRenewStep(until('2026-12-31T10:00:00'), tried, pp('2026-12-29T00:10:00')),
          ).toBe('charge')
     })
     it('stops when the plan, the period or the price changed', () => {
          const now = pp('2026-12-30T10:00:00')
          expect(autoRenewStep({ ...growthMonthly, plan: 'premium' }, saved, now)).toBe('stop')
          expect(autoRenewStep({ ...growthMonthly, period: 'year' }, saved, now)).toBe('stop')
          expect(autoRenewStep(growthMonthly, { ...saved, amount: 39 }, now)).toBe('stop')
     })
})
