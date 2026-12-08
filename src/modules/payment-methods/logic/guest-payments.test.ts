import { describe, expect, it } from 'vitest'

import { guestChoices, guestPaymentsOf, posPaymentsOf, switchPayment } from './guest-payments'

describe('guest payment choices', () => {
     it('an organization saved before the switches existed: all on', () => {
          expect(guestPaymentsOf({ guestPayments: null })).toEqual({
               khqr: true,
               card: true,
               cash: true,
          })
          expect(guestPaymentsOf({ guestPayments: { card: false, cash: null } })).toMatchObject({
               card: false,
               cash: true,
          })
     })

     it('KHQR first, as the guide; online ones only while ABA PayWay is on', () => {
          const all = guestPaymentsOf({})
          expect(guestChoices(all, true)).toEqual(['khqr', 'card', 'cash'])
          expect(guestChoices(all, false)).toEqual(['card', 'cash'])
     })

     it('a method switched off is never offered', () => {
          const some = guestPaymentsOf({ guestPayments: { khqr: false, card: false } })
          expect(guestChoices(some, true)).toEqual(['cash'])
     })
})

describe('where each method can be used: guests and the POS', () => {
     const on = (r: ReturnType<typeof switchPayment>) => (r.ok ? r.next : null)
     const all = { guest: guestPaymentsOf({}), pos: posPaymentsOf({}) }

     it('cash off for guests only: the cashier still takes cash at the counter', () => {
          const next = on(switchPayment(all, { channel: 'guest', method: 'cash', on: false }))
          expect(next?.guest.cash).toBe(false)
          expect(next?.pos.cash).toBe(true)
     })

     it('cash off on the POS: off for guests too (they pay cash to a staff member)', () => {
          const next = on(switchPayment(all, { channel: 'pos', method: 'cash', on: false }))
          expect(next?.pos.cash).toBe(false)
          expect(next?.guest.cash).toBe(false)
     })

     it('card on for guests: on at the POS too', () => {
          const off = {
               guest: { ...all.guest, card: false },
               pos: { ...all.pos, card: false },
          }
          const next = on(switchPayment(off, { channel: 'guest', method: 'card', on: true }))
          expect(next?.pos.card).toBe(true)
     })

     it('ABA KHQR: guests and the POS each on their own', () => {
          const next = on(switchPayment(all, { channel: 'guest', method: 'khqr', on: false }))
          expect(next?.pos.khqr).toBe(true)
          expect(
               on(switchPayment(all, { channel: 'pos', method: 'khqr', on: false }))?.guest.khqr,
          ).toBe(true)
     })

     it('each side keeps at least one way to pay', () => {
          const onlyCash = {
               guest: { khqr: false, card: false, cash: true },
               pos: { khqr: false, card: false, cash: true },
          }
          expect(switchPayment(onlyCash, { channel: 'guest', method: 'cash', on: false })).toEqual({
               ok: false,
               empty: 'guest',
          })
          expect(switchPayment(onlyCash, { channel: 'pos', method: 'cash', on: false })).toEqual({
               ok: false,
               empty: 'pos',
          })
     })

     it('only KHQR for guests and ABA PayWay off since: a staff member takes it', () => {
          expect(guestChoices({ khqr: true, card: false, cash: false }, false)).toEqual([
               'card',
               'cash',
          ])
     })
})
