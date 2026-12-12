/** English — the source of truth for Plan & billing (subscriptions module): km and zh must match it. */
import type { PlanPeriod } from '@/modules/core'
import type {
     PlanInvoiceKind,
     PlanInvoiceStatus,
     PlanPaidVia,
     PlanState,
     SubscriptionsErrorCode,
} from '@/modules/subscriptions'
import type { PluralForms } from '@/shared/i18n/format'

export const subscriptions = {
     meta: { title: 'Plan & billing' },
     intro: 'Your tok-scan plan: what it includes, what you use, and your invoices.',
     /** The green bar on top (guide p.26), by how the plan stands */
     banner: {
          trial: 'You’re on the free trial: {days} left. Choose a plan to keep going.',
          trialNoEnd: 'You’re on the free trial. Choose a plan when you’re ready.',
          trialEnded: 'Your free trial has ended. Choose a plan to keep using tok-scan.',
          active: 'You’re on {plan}. It renews on {date}.',
          renewSoon: 'Your {plan} plan ends on {date}. Renew now so nothing stops.',
          overdue: 'Your {plan} plan ended on {date}. Pay to continue.',
          contract: 'You’re on {plan}, set up with the tok-scan team.',
          choose: 'Choose a plan',
          renew: 'Renew {plan}',
     } satisfies Record<PlanState | 'trialNoEnd' | 'choose' | 'renew', string>,
     days: { one: '{count} day', other: '{count} days' } as PluralForms,
     /** Monthly / Yearly, plan limits and features: the landing page's pricing texts (one copy) */
     periods: {
          /** "per month" in a price: $49 / month */
          per: { month: 'month', year: 'year' } satisfies Record<PlanPeriod, string>,
     },
     current: {
          label: 'Current plan',
          trial: 'Free trial',
          price: '{price} / {per}',
          free: 'Free',
          trialEnds: 'Trial ends {date}',
          paidUntil: 'Paid until {date}',
          contract: 'Arranged with the tok-scan team',
          state: {
               trial: 'Trial',
               trialEnded: 'Trial ended',
               active: 'Active',
               renewSoon: 'Renews soon',
               overdue: 'Overdue',
               contract: 'Active',
          } satisfies Record<PlanState, string>,
          booked: 'Booked: {plan} · {period} from {date}, already paid.',
     },
     usage: {
          title: 'Usage',
          outlets: 'Outlets',
          tables: 'Tables',
          staff: 'Staff seats',
          noLimit: 'no limit',
     },
     plans: {
          title: 'Plans',
          perYear: '/ year',
          monthlyEquivalent: '{amount} a month',
          current: 'Current plan',
          choose: 'Choose',
          upgrade: 'Upgrade',
          switch: 'Switch',
          renew: 'Renew',
          tooBig: 'Too small for what you use now',
          note: 'Guests’ payments (KHQR, ABA, cash) go straight to your own accounts — tok-scan only bills the plan.',
     },
     /** Choosing a plan: what it costs and when it starts */
     confirm: {
          title: '{plan} · {period}',
          new: 'Starts as soon as it’s paid, for one {per}: until {end}.',
          renewal: 'Continues from {start} for one more {per}: until {end}.',
          upgrade: '{plan} starts as soon as it’s paid. You pay only the difference for the {days} left; it still renews on {end}.',
          scheduled:
               'Starts on {start}, when your current period ends, until {end}. Pay now or any time before.',
          price: 'Price',
          upgradePrice: '{plan} for the days left',
          credit: 'Unused days of your current plan',
          total: 'To pay',
          create: 'Continue to payment',
          creating: 'One moment…',
          cancel: 'Cancel',
          overTitle: 'This plan is too small for what you use',
          over: {
               outlets: 'You have {used} outlets; this plan allows {limit}.',
               tables: 'You have {used} tables; this plan allows {limit}.',
               staff: 'You have {used} active staff; this plan allows {limit}.',
          },
          overHint: 'Remove or switch off the extra ones first, then choose it again.',
     },
     /** The invoice waiting for payment */
     open: {
          title: 'Waiting for payment',
          what: '{plan} · {period} · invoice {number}',
          covers: 'Covers {start} – {end}',
          payAba: 'Pay {amount} with ABA KHQR',
          transferTitle: 'Or pay by bank transfer',
          transfer:
               '{details} — write {number} in the transfer note. The tok-scan team marks it paid, usually within one working day.',
          transferContact:
               'To pay by bank transfer, contact the tok-scan team and quote {number}. We mark it paid, usually within one working day.',
          abaOff: 'Paying online isn’t available yet: pay by bank transfer.',
          cancel: 'Cancel this invoice',
          cancelTitle: 'Cancel invoice {number}?',
          cancelBody: 'Nothing is charged. You can choose a plan again at any time.',
          keep: 'Keep it',
          cancelled: 'Invoice cancelled.',
     },
     /** ABA KHQR (tok-scan's own ABA account) */
     pay: {
          title: 'Pay with ABA KHQR',
          payee: 'TOK-SCAN',
          expiresIn: 'Expires in {time}',
          waiting: 'Waiting for payment…',
          late: 'The code ran out — still checking with ABA…',
          dontPayTwice: 'Paid already? Wait a moment — don’t pay twice.',
          openApp: 'Open ABA Mobile',
          close: 'Close',
          secured: 'Secured by ABA PayWay',
          paid: 'Paid — thank you! Your plan is updated.',
          simulate: 'Simulate payment (test)',
          decline: 'Simulate decline (test)',
          declined: 'The payment was declined. Try again.',
     },
     history: {
          title: 'Billing history',
          caption: 'Your tok-scan invoices, newest first',
          empty: 'No invoices yet.',
          columns: { number: 'Invoice', period: 'Period', amount: 'Amount', status: 'Status' },
          status: { unpaid: 'Unpaid', paid: 'Paid', void: 'Cancelled' } satisfies Record<
               PlanInvoiceStatus,
               string
          >,
          via: { aba: 'ABA', manual: 'Transfer' } satisfies Record<PlanPaidVia, string>,
     },
     kinds: {
          new: 'New plan',
          renewal: 'Renewal',
          upgrade: 'Upgrade',
          scheduled: 'From next period',
     } satisfies Record<PlanInvoiceKind, string>,
     /** tok-scan's console: a restaurant's plan, marking a bank transfer paid */
     console: {
          title: 'Plan & billing',
          paidUntil: '{plan} · {period} · paid until {date}',
          manual: '{plan}, set by tok-scan',
          noInvoice: 'No invoice waiting for payment.',
          waiting: 'Waiting for payment',
          reference: 'Bank reference',
          referenceHint: 'From the transfer, so it can be found later (optional).',
          markPaid: 'Mark paid…',
          markTitle: 'Mark {number} paid?',
          markBody:
               'Only once the {amount} transfer is in tok-scan’s bank account. The plan changes at once.',
          confirmMark: 'Yes, mark paid',
          marked: 'Marked paid — the plan is updated.',
          paidByAba: 'It was already paid with ABA — recorded.',
          cancel: 'Cancel invoice…',
          cancelTitle: 'Cancel invoice {number}?',
          cancelBody: 'Nothing is charged. The restaurant can choose a plan again at any time.',
          confirmCancel: 'Yes, cancel',
          cancelled: 'Invoice cancelled.',
          keep: 'Keep it',
          lastPaid: 'Last paid: {number} · {amount} · {date} ({via})',
     },
     /** The dashboard's notice: shown only when the plan needs the owner (with the details) */
     notice: {
          invoice: 'Invoice {number} for {plan} · {period} is waiting for payment: {amount}.',
          trialSoon:
               'Your free trial ends on {date}: {days} left. Choose a plan to keep using tok-scan.',
          trialEnded: 'Your free trial ended on {date}. Choose a plan to keep using tok-scan.',
          renewSoon:
               'Your {plan} plan ({period}, {price}) ends on {date}: {days} left. Renew so nothing stops.',
          overdue: 'Your {plan} plan ({period}) ended on {date}. Pay to continue.',
          pay: 'Pay {amount}',
     },
     errors: {
          required: 'This is required.',
          tooLong: 'This is too long.',
          generic: 'Something went wrong. Please try again.',
          forbidden: 'Only the owner can change the plan.',
          planInvalid: 'Choose Starter, Growth or Premium — for Chain, talk to sales.',
          overLimit: 'This plan is too small for what you use now.',
          booked: 'A change is already paid and starts at your next period. Choose again after it starts.',
          abaOff: 'Paying online isn’t available yet: pay by bank transfer.',
          abaFailed: 'ABA didn’t answer. Please try again in a moment.',
          notUnpaid: 'This invoice is no longer waiting for payment.',
     } satisfies Record<SubscriptionsErrorCode, string>,
}

export type SubscriptionsContent = typeof subscriptions
