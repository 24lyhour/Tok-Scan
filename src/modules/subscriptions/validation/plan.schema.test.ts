import { describe, expect, it } from 'vitest'

import { markPaidSchema, planChoiceSchema } from './plan.schema'

describe('planChoiceSchema', () => {
     it('a self-serve plan, monthly or yearly', () => {
          expect(planChoiceSchema.parse({ plan: 'growth', period: 'year' })).toEqual({
               plan: 'growth',
               period: 'year',
          })
     })
     it('refuses Chain, the trial and unknown periods', () => {
          expect(planChoiceSchema.safeParse({ plan: 'chain', period: 'month' }).success).toBe(false)
          expect(planChoiceSchema.safeParse({ plan: 'trial', period: 'month' }).success).toBe(false)
          expect(planChoiceSchema.safeParse({ plan: 'growth', period: 'week' }).success).toBe(false)
     })
})

describe('markPaidSchema', () => {
     it('an invoice id, and an optional reference trimmed to 120 characters', () => {
          expect(markPaidSchema.parse({ invoice: '12', reference: '  ABA 0042 ' })).toEqual({
               invoice: 12,
               reference: 'ABA 0042',
          })
          expect(markPaidSchema.parse({ invoice: 3 }).reference).toBe('')
          expect(markPaidSchema.safeParse({ invoice: 3, reference: 'x'.repeat(121) }).success).toBe(
               false,
          )
     })
})
