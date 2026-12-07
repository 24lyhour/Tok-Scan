/**
 * Payment methods types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collection's constants.ts, form types from validation/.
 */
import type { PaymentMethod } from '@/payload-types'

/** Database: one payment method */
export type { PaymentMethod }

/** Allowed values */
export type { PaymentMethodStatus } from '../collections/payment-methods/constants'

/** Errors and form results */
export type { PaymentMethodsErrorCode, PaymentMethodsFormState } from '../validation/errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { PaymentMethodField, PaymentMethodInput } from '../validation/payment-method.schema'

/** Screens: a row of the /payment-methods list */
export type PaymentMethodRow = Pick<PaymentMethod, 'id' | 'name' | 'status'>
