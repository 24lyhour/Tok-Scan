import { describe, expect, it } from 'vitest'

import { dayAtRestaurant, nextDay } from '@/shared/lib/time'

import { autoRateSchema, exchangeRateSchema } from './exchange-rate.schema'

describe('exchangeRateSchema', () => {
     it('reads "4,100" and rounds', () => {
          expect(exchangeRateSchema.parse({ rate: '4,100' })).toEqual({ rate: 4100 })
          expect(exchangeRateSchema.parse({ rate: 4085.6 })).toEqual({ rate: 4086 })
     })
     it('refuses an empty or unlikely rate', () => {
          for (const rate of ['', 'abc', 999, 10001]) {
               const result = exchangeRateSchema.safeParse({ rate })
               expect(result.success).toBe(false)
               expect(result.error?.issues[0]?.message).toBe('rateRange')
          }
     })
})

describe('exchangeRateSchema → startsOn', () => {
     it('takes tomorrow or later, empty = now', () => {
          const tomorrow = nextDay(dayAtRestaurant())
          expect(exchangeRateSchema.parse({ rate: '4100', startsOn: '' }).startsOn).toBeUndefined()
          expect(exchangeRateSchema.parse({ rate: '4100', startsOn: tomorrow }).startsOn).toBe(
               tomorrow,
          )
     })
     it('refuses today, a past day or a wrong date', () => {
          for (const startsOn of [dayAtRestaurant(), '2020-01-01', '12/12/2026']) {
               const result = exchangeRateSchema.safeParse({ rate: '4100', startsOn })
               expect(result.error?.issues[0]?.message).toBe('dateInvalid')
          }
     })
})

describe('autoRateSchema', () => {
     it('reads a rounding we offer and an adjustment, "−50" with a real minus sign too', () => {
          expect(autoRateSchema.parse({ rounding: '100', adjust: '' })).toEqual({
               rounding: 100,
               adjust: 0,
          })
          expect(autoRateSchema.parse({ rounding: '50', adjust: '−50' })).toEqual({
               rounding: 50,
               adjust: -50,
          })
          expect(autoRateSchema.parse({ rounding: 1, adjust: '+25.4' })).toEqual({
               rounding: 1,
               adjust: 25,
          })
     })
     it('refuses another rounding or an adjustment beyond ±500', () => {
          expect(
               autoRateSchema.safeParse({ rounding: '25', adjust: 0 }).error?.issues[0]?.message,
          ).toBe('roundingInvalid')
          expect(
               autoRateSchema.safeParse({ rounding: 100, adjust: '-501' }).error?.issues[0]
                    ?.message,
          ).toBe('adjustRange')
          expect(
               autoRateSchema.safeParse({ rounding: 100, adjust: 'abc' }).error?.issues[0]?.message,
          ).toBe('adjustRange')
     })
})
