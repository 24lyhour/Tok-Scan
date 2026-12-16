import { describe, expect, it } from 'vitest'

import { settings } from '@/i18n/en/settings'
import { interpolate } from '@/shared/i18n/format'

import {
     type ClockedInAlert,
     clockedInMessage,
     type ShiftClosedAlert,
     shiftClosedMessage,
} from './shift-message'

const copy = settings.notifications.message.shift

const cashier: ShiftClosedAlert = {
     staff: 'Dara',
     role: 'Cashier',
     where: 'Kiri · Main · Morning · 6:02 AM–2:05 PM',
     net: '$520.00',
     orders: '18',
     taken: { net: '$567.00', cash: '$260.00' },
     discounts: { count: '3', amount: '−$20.00' },
     cancelled: '1',
     drawer: { off: 'short', difference: '−$2.00', counted: '$303.00', expected: '$305.00' },
     forgotten: false,
     drawerOpen: null,
}

describe('shiftClosedMessage', () => {
     it('a cashier: sales, money taken, discounts, and the drawer short', () => {
          expect(shiftClosedMessage(cashier, copy, interpolate).split('\n')).toEqual([
               '👤 <b>Shift closed — Dara (Cashier)</b>',
               'Kiri · Main · Morning · 6:02 AM–2:05 PM',
               'Net sales $520.00 · Orders 18',
               'Net taken $567.00 · Cash $260.00',
               'Discounts (3) −$20.00 · Cancelled 1',
               '⚠️ <b>Cash short −$2.00</b>',
               'Counted $303.00 · expected $305.00',
          ])
     })

     it('a balanced drawer, and a waiter who took no money', () => {
          const balanced = shiftClosedMessage(
               { ...cashier, drawer: { ...cashier.drawer!, off: null } },
               copy,
               interpolate,
          )
          expect(balanced).toContain('✅ Cash drawer balanced · Counted $303.00')
          const waiter = shiftClosedMessage(
               {
                    ...cashier,
                    staff: 'Sophea <b>',
                    role: '',
                    taken: null,
                    discounts: null,
                    cancelled: null,
                    drawer: null,
               },
               copy,
               interpolate,
          )
          expect(waiter.split('\n')).toEqual([
               '👤 <b>Shift closed — Sophea &lt;b&gt;</b>',
               'Kiri · Main · Morning · 6:02 AM–2:05 PM',
               'Net sales $520.00 · Orders 18',
               'No cash drawer · no money taken',
          ])
     })
})

describe('shiftClosedMessage — forgotten', () => {
     it('not clocked out, drawer still open: both said, no "no cash drawer" line', () => {
          const lines = shiftClosedMessage(
               { ...cashier, drawer: null, taken: null, forgotten: true, drawerOpen: '$120.00' },
               copy,
               interpolate,
          ).split('\n')
          expect(lines.slice(-2)).toEqual([
               '⚠️ <b>Cash drawer still open · expected $120.00</b>',
               '⚠️ <b>Didn’t clock out — closed at the end of the shift</b>',
          ])
          expect(lines).not.toContain('No cash drawer · no money taken')
     })
})

describe('clockedInMessage', () => {
     const inCopy = settings.notifications.message.clockIn
     const dara: ClockedInAlert = {
          staff: 'Dara <A>',
          role: 'Cashier',
          where: 'Kiri · Main · Morning',
          time: '6:20 AM',
          planned: { from: '6:00 AM', to: '2:00 PM' },
          late: '20',
          auto: false,
          drawer: null,
     }

     it('late: said in bold, with their shift; text escaped', () => {
          expect(clockedInMessage(dara, inCopy, interpolate).split('\n')).toEqual([
               '🟢 <b>Clocked in — Dara &lt;A&gt; (Cashier)</b>',
               'Kiri · Main · Morning',
               '🕒 At 6:20 AM · Shift 6:00 AM–2:00 PM',
               '⏰ <b>Late 20 min</b>',
          ])
     })

     it('on time; automatic; no shift set', () => {
          expect(clockedInMessage({ ...dara, late: null }, inCopy, interpolate)).toContain(
               '✅ On time',
          )
          expect(
               clockedInMessage({ ...dara, late: null, auto: true }, inCopy, interpolate),
          ).toContain('🤖 Automatic (shift started)')
          const free = clockedInMessage({ ...dara, late: null, planned: null }, inCopy, interpolate)
          expect(free.split('\n')).toEqual([
               '🟢 <b>Clocked in — Dara &lt;A&gt; (Cashier)</b>',
               'Kiri · Main · Morning',
               '🕒 At 6:20 AM',
          ])
     })

     it('with the drawer opened: what is in it, from whom, added on top', () => {
          const withDrawer = clockedInMessage(
               {
                    ...dara,
                    late: null,
                    drawer: {
                         total: '$35.00',
                         from: { name: 'Vanna', amount: '$25.00' },
                         added: '$10.00',
                    },
               },
               inCopy,
               interpolate,
          )
          expect(withDrawer.split('\n').at(-1)).toBe(
               '💵 Drawer $35.00 — from Vanna $25.00 + added $10.00',
          )
          const fresh = clockedInMessage(
               { ...dara, late: null, drawer: { total: '$30.00', from: null, added: null } },
               inCopy,
               interpolate,
          )
          expect(fresh.split('\n').at(-1)).toBe('💵 Drawer $30.00')
     })
})
