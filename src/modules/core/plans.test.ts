import { describe, expect, it } from 'vitest'

import {
     limitsFor,
     menuLimitFor,
     MENU_TEMPLATE_ACCESS,
     PLAN_LIMITS,
     planOf,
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
