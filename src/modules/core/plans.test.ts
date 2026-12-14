import { describe, expect, it } from 'vitest'

import {
     isSmaller,
     limitsFor,
     menuLimitFor,
     MENU_TEMPLATE_ACCESS,
     PLAN_LIMITS,
     planLockOf,
     planOf,
     stricterLimits,
     TRIAL_LIMITS,
} from './plans'

describe('plans', () => {
     it('the free trial is 1 outlet and 5 tables', () => {
          expect(TRIAL_LIMITS).toEqual({ outlets: 1, tables: 5, staff: 3 })
          expect(limitsFor({})).toEqual(TRIAL_LIMITS)
          expect(limitsFor({ plan: 'trial' })).toEqual(TRIAL_LIMITS)
     })

     it('the trial never allows more than the smallest paid plan', () => {
          const starter = PLAN_LIMITS.starter!
          expect(TRIAL_LIMITS.tables).toBeLessThanOrEqual(starter.tables)
          expect(TRIAL_LIMITS.outlets).toBeLessThanOrEqual(starter.outlets)
     })

     it('bigger plans never allow less', () => {
          const order = [PLAN_LIMITS.starter!, PLAN_LIMITS.growth!, PLAN_LIMITS.premium!]
          for (let i = 1; i < order.length; i++) {
               expect(order[i]!.tables).toBeGreaterThan(order[i - 1]!.tables)
               expect(order[i]!.outlets).toBeGreaterThan(order[i - 1]!.outlets)
          }
     })

     it('a paid plan gives its own limits (set by tok-scan staff)', () => {
          expect(limitsFor({ plan: 'growth' })).toEqual(PLAN_LIMITS.growth)
          expect(limitsFor({ plan: 'chain' })).toBeNull()
     })

     it('menu templates: one free template until Growth', () => {
          expect(planOf({})).toBe('trial')
          expect(planOf({ plan: 'nonsense' })).toBe('trial')
          expect(planOf({ plan: 'growth' })).toBe('growth')
          expect(MENU_TEMPLATE_ACCESS.trial).toBe('free')
          expect(MENU_TEMPLATE_ACCESS.starter).toBe('free')
          expect(MENU_TEMPLATE_ACCESS.growth).toBe('all')
          expect(MENU_TEMPLATE_ACCESS.premium).toBe('all')
     })
})

describe('menuLimitFor', () => {
     it('free trial and Starter: 3 menus; Growth and up: no limit', () => {
          expect(menuLimitFor({ plan: 'trial' })).toBe(3)
          expect(menuLimitFor({ plan: 'starter' })).toBe(3)
          expect(menuLimitFor({ plan: 'growth' })).toBeNull()
          expect(menuLimitFor({})).toBe(3)
     })
})

describe('planLockOf (paid: 2 days of grace, then locked · trial: locked at once)', () => {
     const ended = '2026-12-10T10:00:00.000Z'
     const at = (iso: string) => new Date(iso)
     it('runs until its end; 2 days of grace; then locked', () => {
          const paid = { plan: 'growth', paidUntil: ended }
          expect(planLockOf(paid, at('2026-12-10T09:59:00Z'))).toBeNull()
          expect(planLockOf(paid, at('2026-12-11T10:00:00Z'))).toMatchObject({
               kind: 'grace',
               locksAt: at('2026-12-12T10:00:00Z'),
          })
          expect(planLockOf(paid, at('2026-12-12T10:00:00Z'))?.kind).toBe('locked')
     })
     it('the free trial has no grace: locked the moment it ends', () => {
          const trial = { plan: 'trial', trialEndsAt: ended }
          expect(planLockOf(trial, at('2026-12-10T09:59:00Z'))).toBeNull()
          expect(planLockOf(trial, at('2026-12-10T10:00:00Z'))?.kind).toBe('locked')
     })
     it('never Chain (a contract), nor a plan or trial without an end date', () => {
          const late = at('2027-06-01T00:00:00Z')
          expect(planLockOf({ plan: 'chain', paidUntil: ended }, late)).toBeNull()
          expect(planLockOf({ plan: 'premium', paidUntil: null }, late)).toBeNull()
          expect(planLockOf({ plan: 'trial', trialEndsAt: null }, late)).toBeNull()
     })
})

describe('stricterLimits / isSmaller (a smaller plan booked next)', () => {
     const growth = PLAN_LIMITS.growth!
     const starter = PLAN_LIMITS.starter!

     it('takes the smaller of each limit', () => {
          expect(stricterLimits(growth, starter)).toEqual(starter)
          expect(
               stricterLimits({ outlets: 1, tables: 60, staff: 25 }, { ...starter, tables: 99 }),
          ).toEqual({ outlets: 1, tables: 60, staff: 5 })
     })

     it('no fixed limit (Chain) gives way to the other plan', () => {
          expect(stricterLimits(null, starter)).toEqual(starter)
          expect(stricterLimits(growth, null)).toEqual(growth)
          expect(stricterLimits(null, null)).toBeNull()
     })

     it('a plan is smaller when it allows less of anything', () => {
          expect(isSmaller(growth, starter)).toBe(true)
          expect(isSmaller(starter, growth)).toBe(false)
          expect(isSmaller(growth, growth)).toBe(false)
          expect(isSmaller(null, starter)).toBe(true)
          expect(isSmaller(growth, null)).toBe(false)
     })
})
