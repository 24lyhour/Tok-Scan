/** English — Module 3: the guest's bill and receipt, and the staff Billing page (cash). */
import type { BillingErrorCode } from '@/modules/billing/rules'
import type { PluralForms } from '@/shared/i18n/format'

export type BillingContent = {
     /** Guest: /r/{org}/t/{label}/bill (guide S07, S10, S11) */
     guest: {
          title: string
          /** `{label}` */
          table: string
          tableColumn: string
          items: string
          subtotal: string
          serviceCharge: string
          vat: string
          total: string
          /** `{amount}` (KHR …) `{rate}` */
          riel: string
          request: string
          requestHint: string
          requested: string
          requestedBody: string
          inProgress: string
          empty: string
          myOrders: string
          orderMore: string
          paidTitle: string
          paidBody: string
          receipt: string
          invoice: string
          date: string
          method: string
          received: string
          change: string
          paid: string
     }
     /** Staff: /billing (guide p.11 + p.14) */
     desk: {
          metaTitle: string
          intro: string
          tables: string
          none: string
          requested: string
          dining: string
          /** `{label}` */
          table: string
          orders: PluralForms
          pick: string
          /** `{table}` */
          bill: string
          item: string
          qty: string
          amount: string
          subtotal: string
          serviceCharge: string
          vat: string
          total: string
          /** `{amount}` */
          riel: string
          notReady: string
          nothing: string
          cash: string
          due: string
          received: string
          /** The round-amount chips */
          quick: string
          exact: string
          change: string
          notEnough: string
          /** `{amount}` */
          confirm: string
          saving: string
          /** `{invoice}` */
          paid: string
          /** `{amount}` */
          giveBack: string
          paidToday: string
          columns: { invoice: string; table: string; total: string; method: string; time: string }
          nonePaid: string
          soon: string
     }
     methods: { cash: string; khqr: string; aba: string; card: string; other: string }
     errors: Record<BillingErrorCode, string>
}

export const billing: BillingContent = {
     guest: {
          title: 'Your bill',
          table: 'Table {label}',
          tableColumn: 'Table',
          items: 'Items',
          subtotal: 'Subtotal',
          serviceCharge: 'Service charge',
          vat: 'VAT',
          total: 'Total',
          riel: '≈ {amount} @ {rate}',
          request: 'Request bill',
          requestHint: 'A staff member will come to your table to take payment.',
          requested: 'Bill requested',
          requestedBody: 'A staff member is on the way. You can pay in cash.',
          inProgress:
               'Some dishes are still on their way. Your bill is ready once everything is served.',
          empty: 'Nothing to pay yet.',
          myOrders: 'My orders',
          orderMore: 'Order more',
          paidTitle: 'Payment successful',
          paidBody: 'Thank you for dining with us!',
          receipt: 'Receipt',
          invoice: 'Invoice',
          date: 'Date',
          method: 'Method',
          received: 'Received',
          change: 'Change',
          paid: 'Paid',
     },
     desk: {
          metaTitle: 'Billing',
          intro: 'Take payment for a table: check the bill, enter the cash received, give the change. Paying closes the table.',
          tables: 'Tables to pay',
          none: 'No table to pay right now.',
          requested: 'Bill requested',
          dining: 'Dining',
          table: 'Table {label}',
          orders: { one: '{count} order', other: '{count} orders' },
          pick: 'Choose a table to see its bill.',
          bill: 'Bill · {table}',
          item: 'Item',
          qty: 'Qty',
          amount: 'Amount',
          subtotal: 'Subtotal',
          serviceCharge: 'Service charge',
          vat: 'VAT',
          total: 'Total',
          riel: '≈ {amount}',
          notReady: 'Serve or cancel the remaining orders first.',
          nothing: 'Nothing to pay at this table yet.',
          cash: 'Cash',
          due: 'Amount to pay',
          received: 'Received (USD)',
          quick: 'Quick amounts',
          exact: 'Exact',
          change: 'Change to return',
          notEnough: 'Not enough received yet',
          confirm: 'Confirm cash · {amount}',
          saving: 'Saving…',
          paid: 'Paid · {invoice}',
          giveBack: 'Give back {amount}',
          paidToday: 'Paid today',
          columns: {
               invoice: 'Invoice',
               table: 'Table',
               total: 'Total',
               method: 'Method',
               time: 'Time',
          },
          nonePaid: 'No payment yet today.',
          soon: 'Discounts, KHQR / ABA and split bills come next.',
     },
     methods: { cash: 'Cash', khqr: 'KHQR', aba: 'ABA Pay', card: 'Card', other: 'Other' },
     errors: {
          generic: 'Something went wrong. Please try again.',
          notReady:
               'Some orders are still waiting, cooking or ready to serve. Serve or cancel them first.',
          nothingToPay: 'There is nothing to pay at this table yet.',
          notEnough: 'The cash received is less than the total.',
          alreadyPaid: 'This bill has just been paid.',
          invalidTable:
               'This QR code doesn’t work any more. Please scan the code on your table again.',
     },
}
