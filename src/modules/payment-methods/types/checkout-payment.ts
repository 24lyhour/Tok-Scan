/**
 * Checkout payments types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collection's constants.ts, form types from validation/.
 */
import type { CheckoutPayment } from '@/payload-types'

/** Database: one checkout payment */
export type { CheckoutPayment }

/** Allowed values */
export type { CheckoutPaymentStatus } from '../collections/checkout-payments/constants'

/** Errors and form results */
export type {
     CheckoutPaymentErrorCode,
     CheckoutPaymentFormState,
} from '../validation/checkout-payment.errors'

/** Forms: field names (input) and clean data (after Zod) */
export type {
     CheckoutPaymentField,
     CheckoutPaymentInput,
} from '../validation/checkout-payment.schema'

/** Screens: a row of the /checkout-payments list */
export type CheckoutPaymentRow = Pick<CheckoutPayment, 'id' | 'name' | 'status'>
