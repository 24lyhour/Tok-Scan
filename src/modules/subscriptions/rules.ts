/**
 * BROWSER-SAFE entry of the subscriptions module: constants, Zod schemas, error codes and the pure
 * billing rules (no server code), for client code in OTHER modules. Inside, import relatively.
 */
export * from './collections/plan-invoices/constants'
export { MARK_PAID_FIELDS, markPaidSchema, planChoiceSchema } from './validation/plan.schema'
export {
     isSubscriptionsErrorCode,
     SUBSCRIPTIONS_ERROR_CODES,
     validate as validateSubscriptions,
} from './validation/errors'
export { planState, priceOf, type PlanState } from './logic/billing'
export type * from './types'
