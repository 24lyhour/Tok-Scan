import { describe, expect, it } from 'vitest'

import { lastDays, percentChange, planMix, signupsByWeek, summarizeGmv, topByGmv } from './overview'

describe('lastDays', () => {
     it('ends today, oldest first, across a month end', () => {
          expect(lastDays('2026-12-02', 4)).toEqual([
               '2026-11-29',
               '2026-11-30',
               '2026-12-01',
               '2026-12-02',
          ])
     })
})

describe('summarizeGmv', () => {
     const days = ['2026-12-10', '2026-12-11', '2026-12-12']
     const rows = [
          { org: 1, day: '2026-12-10', gmv: 10.1, bills: 1 },
          { org: 2, day: '2026-12-10', gmv: 5.2, bills: 2 },
          { org: 1, day: '2026-12-12', gmv: 20, bills: 3 },
          // Before the range: left out
          { org: 3, day: '2026-12-09', gmv: 999, bills: 9 },
     ]

     it('totals the range, every day (0 when nothing was paid) and each restaurant', () => {
          const sum = summarizeGmv(rows, days)
          expect(sum.total).toBe(35.3)
          expect(sum.bills).toBe(6)
          expect(sum.byDay).toEqual([
               { day: '2026-12-10', gmv: 15.3 },
               { day: '2026-12-11', gmv: 0 },
               { day: '2026-12-12', gmv: 20 },
          ])
          expect(sum.byOrg.get(1)).toEqual({ gmv: 30.1, bills: 4 })
          expect(sum.byOrg.has(3)).toBe(false)
     })

     it('rounds to the cent', () => {
          const sum = summarizeGmv(
               [
                    { org: 1, day: '2026-12-10', gmv: 0.1, bills: 1 },
                    { org: 1, day: '2026-12-10', gmv: 0.2, bills: 1 },
               ],
               days,
          )
          expect(sum.total).toBe(0.3)
     })
})

describe('topByGmv', () => {
     it('biggest first, ties by the lower id, nothing at $0, at most the limit', () => {
          const byOrg = new Map([
               [5, { gmv: 10, bills: 1 }],
               [2, { gmv: 10, bills: 2 }],
               [9, { gmv: 50, bills: 4 }],
               [7, { gmv: 0, bills: 0 }],
          ])
          expect(topByGmv(byOrg).map((r) => r.org)).toEqual([9, 2, 5])
          expect(topByGmv(byOrg, 1)).toEqual([{ org: 9, gmv: 50, bills: 4 }])
     })
})

describe('percentChange', () => {
     it('one decimal; null with nothing before', () => {
          expect(percentChange(112.4, 100)).toBe(12.4)
          expect(percentChange(50, 100)).toBe(-50)
          expect(percentChange(10, 0)).toBeNull()
     })
})

describe('signupsByWeek', () => {
     it('7-day buckets ending today, oldest first, named by their first day', () => {
          const weeks = signupsByWeek(
               ['2026-12-12', '2026-12-06', '2026-12-05', '2026-11-29', '2026-10-01'],
               '2026-12-12',
               3,
          )
          expect(weeks).toEqual([
               // 22–28 Nov: nothing (1 Oct is before the 3 weeks)
               { start: '2026-11-22', count: 0 },
               // 29 Nov – 5 Dec
               { start: '2026-11-29', count: 2 },
               { start: '2026-12-06', count: 2 },
          ])
     })
})

describe('planMix', () => {
     it('counts each plan, the free trial first', () => {
          expect(planMix(['trial', 'growth', 'trial'])).toEqual([
               { plan: 'trial', count: 2 },
               { plan: 'starter', count: 0 },
               { plan: 'growth', count: 1 },
               { plan: 'premium', count: 0 },
               { plan: 'chain', count: 0 },
          ])
     })
})
