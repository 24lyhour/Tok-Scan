import { describe, expect, it } from 'vitest'

import { interpolate } from '@/shared/i18n/format'

import { paidBillMessage } from './telegram-message'

const copy = { paid: '{amount} paid', by: 'By {name}' }

describe('paidBillMessage (Telegram, a bill paid)', () => {
     it('amount, restaurant and outlet; table and invoice; each payment; who and when', () => {
          expect(
               paidBillMessage(
                    {
                         restaurant: 'Kiri',
                         outlet: 'Main',
                         invoice: 'INV-KIRI-2612-00042',
                         total: '$24.50',
                         where: 'Table T03',
                         payments: [
                              { method: 'KHQR', amount: '$10.00' },
                              { method: 'Cash', amount: '$14.50' },
                         ],
                         by: 'Dara',
                         at: '14 Dec 2026, 14:32',
                    },
                    copy,
                    interpolate,
               ),
          ).toBe(
               [
                    '💰 <b>$24.50 paid</b> · Kiri · Main',
                    'Table T03 · INV-KIRI-2612-00042',
                    'KHQR $10.00 · Cash $14.50',
                    'By Dara · 14 Dec 2026, 14:32',
               ].join('\n'),
          )
     })

     it('names typed by the restaurant never break the message (HTML escaped)', () => {
          const text = paidBillMessage(
               {
                    restaurant: 'Tom & Jerry <Café>',
                    outlet: 'A&B',
                    invoice: 'INV-1',
                    total: '$1.00',
                    where: 'Counter sale',
                    payments: [{ method: 'Cash', amount: '$1.00' }],
                    by: '<b>x</b>',
                    at: 'now',
               },
               copy,
               interpolate,
          )
          expect(text).toContain('Tom &amp; Jerry &lt;Café&gt; · A&amp;B')
          expect(text).toContain('By &lt;b&gt;x&lt;/b&gt;')
     })
})
