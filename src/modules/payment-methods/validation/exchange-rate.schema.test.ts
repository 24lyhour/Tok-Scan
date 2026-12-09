import { describe, expect, it } from 'vitest'

import { exchangeRateSchema } from './exchange-rate.schema'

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
