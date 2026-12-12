/** Plan invoice values — used by the collection, the billing logic and the screens. Plain data. */
import type { PlanId } from '@/modules/core'

/** Plans a restaurant can pay for itself (Chain is a contract: talk to sales) */
export const SELF_SERVE_PLANS = [
     'starter',
     'growth',
     'premium',
] as const satisfies readonly PlanId[]
export type SelfServePlan = (typeof SELF_SERVE_PLANS)[number]

/** unpaid = waiting for payment · paid · void = replaced by another choice, or cancelled by tok-scan */
export const PLAN_INVOICE_STATUSES = ['unpaid', 'paid', 'void'] as const
export type PlanInvoiceStatus = (typeof PLAN_INVOICE_STATUSES)[number]

/**
 * What the invoice does once paid:
 * - new: a plan from the free trial, or after the paid one ran out — starts when paid;
 * - renewal: the same plan again — starts when the current period ends;
 * - upgrade: a bigger plan, same period — starts when paid, the difference for the days left;
 * - scheduled: a smaller plan, or monthly ↔ yearly — starts when the current period ends.
 */
export const PLAN_INVOICE_KINDS = ['new', 'renewal', 'upgrade', 'scheduled'] as const
export type PlanInvoiceKind = (typeof PLAN_INVOICE_KINDS)[number]

/** aba = paid online (tok-scan's own ABA account) · manual = marked paid by tok-scan (transfer, cash) */
export const PLAN_PAID_VIA = ['aba', 'manual'] as const
export type PlanPaidVia = (typeof PLAN_PAID_VIA)[number]

export const PLAN_INVOICE_LIMITS = { reference: 120 } as const

/** tok-scan's own payment account (console → Payment gateways) */
export const GATEWAY_LIMITS = { merchantId: 64, apiKey: 512, bankTransfer: 300 } as const

/** Number prefix: TS-2612-0001 (tok-scan · year-month · running number in that month) */
export const PLAN_INVOICE_PREFIX = 'TS'
