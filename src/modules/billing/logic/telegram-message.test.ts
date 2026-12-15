import { describe, expect, it } from 'vitest'

import { interpolate } from '@/shared/i18n/format'

import {
     ALERT_MAX_LINES,
     type PaidBillAlert,
     paidBillMessage,
     type RefundAlert,
     refundMessage,
} from './telegram-message'

const copy = {
     paid: '{amount} paid',
     by: 'By {name}',
     total: 'Total',
     more: '+{count} more items',
     receipt: 'View receipt',
}

const bill: PaidBillAlert = {
     restaurant: 'Kiri',
     outlet: 'Main',
     invoice: 'INV-KIRI-2612-00042',
     where: 'Table T03',
     at: '14 Dec 2026, 14:32',
     by: 'Dara',
     lines: [
          { quantity: 2, name: 'Fish Amok', options: [], amount: '$13.00' },
          { quantity: 1, name: 'Iced Coffee', options: ['Less sugar'], amount: '$2.00' },
     ],
     sums: [
          { label: 'Subtotal', value: '$15.00' },
          { label: 'Discount 10%', value: '−$1.50' },
          { label: 'VAT', value: '$1.42' },
     ],
     total: '$14.92',
     riel: '≈ ៛61,200 @ 4,100',
     payments: [
          { method: 'KHQR', amount: '$10.00', note: null },
          { method: 'Cash', amount: '$4.92', note: 'Received $10.00 · Change $5.08' },
     ],
     link: 'https://tok-scan.store/receipt/INV-KIRI-2612-00042',
}

describe('paidBillMessage (Telegram, a bill paid — its receipt)', () => {
     it('heading; the dishes; the totals and ≈ Riel; each payment, who took it, the link', () => {
          expect(paidBillMessage(bill, copy, interpolate)).toBe(
               [
                    '🧾 <b>$14.92 paid</b> · Kiri · Main',
                    'Table T03 · INV-KIRI-2612-00042 · 14 Dec 2026, 14:32',
                    '',
                    '2× Fish Amok — $13.00',
                    '1× Iced Coffee — $2.00',
                    '    <i>Less sugar</i>',
                    '',
                    'Subtotal $15.00',
                    'Discount 10% −$1.50',
                    'VAT $1.42',
                    '<b>Total $14.92</b>',
                    '≈ ៛61,200 @ 4,100',
                    '',
                    '✅ KHQR $10.00',
                    '✅ Cash $4.92 · Received $10.00 · Change $5.08',
                    'By Dara',
                    '<a href="https://tok-scan.store/receipt/INV-KIRI-2612-00042">View receipt</a>',
               ].join('\n'),
          )
     })

     it('a long bill lists the first dishes and counts the rest; no Riel, no link: left out', () => {
          const lines = Array.from({ length: ALERT_MAX_LINES + 3 }, (_, i) => ({
               quantity: 1,
               name: `Dish ${i + 1}`,
               options: [],
               amount: '$1.00',
          }))
          const text = paidBillMessage(
               { ...bill, lines, riel: null, link: null },
               copy,
               interpolate,
          )
          expect(text).toContain(`1× Dish ${ALERT_MAX_LINES} — $1.00`)
          expect(text).not.toContain(`Dish ${ALERT_MAX_LINES + 1} `)
          expect(text).toContain('<i>+3 more items</i>')
          expect(text).not.toContain('≈')
          expect(text).not.toContain('<a ')
     })

     it('names typed by the restaurant never break the message (HTML escaped)', () => {
          const text = paidBillMessage(
               {
                    ...bill,
                    restaurant: 'Tom & Jerry <Café>',
                    outlet: 'A&B',
                    by: '<b>x</b>',
                    lines: [{ quantity: 1, name: 'Fish & <Chips>', options: [], amount: '$1.00' }],
               },
               copy,
               interpolate,
          )
          expect(text).toContain('Tom &amp; Jerry &lt;Café&gt; · A&amp;B')
          expect(text).toContain('1× Fish &amp; &lt;Chips&gt; — $1.00')
          expect(text).toContain('By &lt;b&gt;x&lt;/b&gt;')
     })
})

const refundCopy = {
     refunded: '{amount} refunded',
     reason: 'Reason: {reason}',
     by: 'By {name}',
     approvedBy: 'Approved by {name}',
     soFar: 'Refunded so far {refunded} of {paid}',
     whole: 'Whole bill refunded ({paid})',
}

const refund: RefundAlert = {
     restaurant: 'Kiri',
     outlet: 'Main',
     invoice: 'INV-KIRI-2612-00042',
     number: 'RFD-7Q2K9XAB',
     where: 'Table T03',
     at: '15 Dec 2026, 15:10',
     method: 'Cash',
     amount: '$12.00',
     reason: 'Dish returned — wrong order',
     note: 'cold soup',
     by: 'Dara',
     approvedBy: 'Sokha',
     refunded: '$12.00',
     paid: '$24.50',
     whole: false,
}

describe('refundMessage (Telegram, money given back)', () => {
     it('amount; table and invoice; how and its number; why; who and who approved; how much so far', () => {
          expect(refundMessage(refund, refundCopy, interpolate)).toBe(
               [
                    '↩️ <b>$12.00 refunded</b> · Kiri · Main',
                    'Table T03 · INV-KIRI-2612-00042 · 15 Dec 2026, 15:10',
                    'Cash $12.00 · RFD-7Q2K9XAB',
                    'Reason: Dish returned — wrong order · cold soup',
                    'By Dara · Approved by Sokha',
                    'Refunded so far $12.00 of $24.50',
               ].join('\n'),
          )
     })

     it('the whole bill back; a manager on their own approval is named once; no note', () => {
          const text = refundMessage(
               { ...refund, whole: true, approvedBy: 'Dara', note: '', refunded: '$24.50' },
               refundCopy,
               interpolate,
          )
          expect(text).toContain('Whole bill refunded ($24.50)')
          expect(text).toContain('\nBy Dara\n')
          expect(text).not.toContain('Approved by')
          expect(text).toContain('Reason: Dish returned — wrong order\n')
     })

     it('a note typed by staff never breaks the message (HTML escaped)', () => {
          expect(
               refundMessage({ ...refund, note: '<b>x</b> & y' }, refundCopy, interpolate),
          ).toContain('· &lt;b&gt;x&lt;/b&gt; &amp; y')
     })
})
