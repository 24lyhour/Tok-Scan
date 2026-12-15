import { describe, expect, it } from 'vitest'

import { settings } from '@/i18n/en/settings'
import { interpolate } from '@/shared/i18n/format'

import { type ShiftClosedAlert, shiftClosedMessage } from './shift-message'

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
