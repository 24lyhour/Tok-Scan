import { describe, expect, it } from 'vitest'

import {
     adjustOf,
     autoRate,
     rateStatuses,
     isMarketRateStale,
     rateSettingsOf,
     readMarketRate,
     roundingOf,
} from './exchange-rate'
import { dayAtRestaurant, nextDay, startOfRestaurantDay } from '@/shared/lib/time'

describe('readMarketRate', () => {
     it('reads KHR and the publish time of a success', () => {
          expect(
               readMarketRate({
                    result: 'success',
                    time_last_update_unix: 1765411351,
                    rates: { USD: 1, KHR: 4103.230134 },
               }),
          ).toEqual({ rate: 4103.230134, at: new Date(1765411351 * 1000) })
     })

     it('refuses an error, a missing KHR or a rate no branch may use', () => {
          expect(readMarketRate(null)).toBeNull()
          expect(readMarketRate('nope')).toBeNull()
          expect(readMarketRate({ result: 'error', 'error-type': 'unsupported-code' })).toBeNull()
          expect(readMarketRate({ result: 'success', rates: { USD: 1 } })).toBeNull()
          expect(readMarketRate({ result: 'success', rates: { KHR: '4100' } })).toBeNull()
          expect(readMarketRate({ result: 'success', rates: { KHR: 41 } })).toBeNull()
          expect(readMarketRate({ result: 'success', rates: { KHR: 410000 } })).toBeNull()
     })
})

describe('autoRate', () => {
     it('rounds to the nearest step, then adjusts', () => {
          expect(autoRate(4103.23, 100, 0)).toBe(4100)
          expect(autoRate(4151, 100, 0)).toBe(4200)
          expect(autoRate(4103.23, 50, 0)).toBe(4100)
          expect(autoRate(4126, 50, 0)).toBe(4150)
          expect(autoRate(4103.23, 10, 0)).toBe(4100)
          expect(autoRate(4103.6, 1, 0)).toBe(4104)
          expect(autoRate(4155, 100, -50)).toBe(4150)
          expect(autoRate(4103, 100, 25)).toBe(4125)
     })

     it('keeps the adjustment within ±500 and the rate within 1,000–10,000', () => {
          expect(autoRate(4100, 100, -9999)).toBe(3600)
          expect(autoRate(1020, 100, -500)).toBe(1000)
          expect(autoRate(9980, 100, 500)).toBe(10000)
     })
})

describe('roundingOf / adjustOf', () => {
     it('falls back to 100 and 0', () => {
          expect(roundingOf(50)).toBe(50)
          expect(roundingOf(25)).toBe(100)
          expect(roundingOf(null)).toBe(100)
          expect(adjustOf(-49.6)).toBe(-50)
          expect(adjustOf(Number.NaN)).toBe(0)
          expect(adjustOf(undefined)).toBe(0)
     })
})

describe('isMarketRateStale', () => {
     const now = new Date('2026-12-11T08:00:00Z')
     it('is stale after 36 hours, or with no date', () => {
          expect(isMarketRateStale('2026-12-10T08:00:00Z', now)).toBe(false)
          expect(isMarketRateStale('2026-12-09T19:00:00Z', now)).toBe(true)
          expect(isMarketRateStale(null, now)).toBe(true)
          expect(isMarketRateStale('not a date', now)).toBe(true)
     })
})

describe('rateSettingsOf', () => {
     it('fills in what was never set', () => {
          expect(rateSettingsOf(null)).toEqual({
               mode: 'manual',
               rate: 4100,
               rounding: 100,
               adjust: 0,
               market: null,
               marketAt: null,
          })
          expect(
               rateSettingsOf({
                    exchangeRate: 4050,
                    rateMode: 'auto',
                    rateRounding: 50,
                    rateAdjust: -50,
                    marketRate: 4103.2,
                    marketRateAt: '2026-12-11T00:02:31.000Z',
               }),
          ).toEqual({
               mode: 'auto',
               rate: 4050,
               rounding: 50,
               adjust: -50,
               market: 4103.2,
               marketAt: '2026-12-11T00:02:31.000Z',
          })
     })
})

describe('scheduled rates', () => {
     it('knows the day in Phnom Penh, the next one, and when it starts', () => {
          // 18:00 UTC on the 11th is already 01:00 on the 12th in Phnom Penh
          expect(dayAtRestaurant(new Date('2026-12-11T18:00:00Z'))).toBe('2026-12-12')
          expect(dayAtRestaurant(new Date('2026-12-11T16:59:00Z'))).toBe('2026-12-11')
          expect(nextDay('2026-12-31')).toBe('2027-01-01')
          expect(startOfRestaurantDay('2026-12-12').toISOString()).toBe('2026-12-11T17:00:00.000Z')
     })

     it('marks the first started rate in use, later ones scheduled, older ones earlier', () => {
          const now = new Date('2026-12-11T08:00:00Z')
          expect(
               rateStatuses(
                    [
                         '2026-12-12T17:00:00Z',
                         '2026-12-11T17:00:00Z',
                         '2026-12-11T07:00:00Z',
                         '2026-12-01T00:00:00Z',
                    ],
                    now,
               ),
          ).toEqual(['scheduled', 'scheduled', 'inUse', 'earlier'])
          expect(rateStatuses([null], now)).toEqual(['inUse'])
     })
})
