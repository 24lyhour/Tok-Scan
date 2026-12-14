import { describe, expect, it } from 'vitest'

import {
     anyOnlineMethod,
     linkMethodsOf,
     methodAllows,
     offeredPlanMethods,
     savedPlanMethods,
} from './pay-methods'

const ALL_ON = { khqr: true, abaPay: true, cards: true, autoRenew: true }

describe('plan payment methods (console → Payment methods)', () => {
     it('a switch never saved counts as on', () => {
          expect(savedPlanMethods({})).toEqual(ALL_ON)
          expect(savedPlanMethods({ offerKhqr: null, offerCards: false })).toEqual({
               ...ALL_ON,
               cards: false,
          })
     })

     it('nothing online while tok-scan’s ABA account is not ready', () => {
          const m = offeredPlanMethods(false, {})
          expect(m).toEqual({ khqr: false, abaPay: false, cards: false, autoRenew: false })
          expect(anyOnlineMethod(m)).toBe(false)
     })

     it('auto-renew needs a card or ABA PAY to save it on', () => {
          expect(offeredPlanMethods(true, { offerCards: false, offerAbaPay: false })).toEqual({
               khqr: true,
               abaPay: false,
               cards: false,
               autoRenew: false,
          })
          expect(offeredPlanMethods(true, { offerCards: false }).autoRenew).toBe(true)
     })

     it('linking: a card needs cards, an ABA account needs ABA PAY', () => {
          expect(linkMethodsOf(offeredPlanMethods(true, { offerCards: false }))).toEqual({
               linkCard: false,
               linkAccount: true,
          })
          expect(linkMethodsOf(offeredPlanMethods(true, { offerAutoRenew: false }))).toEqual({
               linkCard: false,
               linkAccount: false,
          })
     })

     it('a payment needs its own switch, and auto-renew when saving it', () => {
          const m = offeredPlanMethods(true, { offerKhqr: false, offerAutoRenew: false })
          expect(methodAllows(m, 'khqr')).toBe(false)
          expect(methodAllows(m, 'card')).toBe(true)
          expect(methodAllows(m, 'card', true)).toBe(false)
          expect(methodAllows(m, 'abaPay')).toBe(true)
          expect(anyOnlineMethod(m)).toBe(true)
     })
})
