/**
 * Plan & billing types in one place — DERIVED only (docs/ARCHITECTURE.md, "Type safety").
 */
import type { PlanInvoice } from '@/payload-types'

/** Database: one tok-scan invoice to a restaurant */
export type { PlanInvoice }

/** Allowed values */
export type {
     PlanInvoiceKind,
     PlanInvoiceStatus,
     PlanPaidVia,
     SelfServePlan,
} from '../collections/plan-invoices/constants'

/** Errors and form results */
export type { SubscriptionsErrorCode, SubscriptionsFormState } from '../validation/errors'
export type { MarkPaidField, PlanChoice } from '../validation/plan.schema'
export type { PlanState, Quote } from '../logic/billing'
export type { StaffProblem, StaffProblemKind } from '../logic/staff-alert'
