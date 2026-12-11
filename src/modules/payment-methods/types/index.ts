/**
 * Payment methods types in one place — DERIVED only (docs/ARCHITECTURE.md, "Type safety").
 */
import type { CheckoutPayment, PaymentMethodSetting } from '@/payload-types'

/** Database: one restaurant's gateway (the API key is never read back), one guest's checkout */
export type { CheckoutPayment, PaymentMethodSetting }

/** Allowed values */
export type {
     GuestPayMethod,
     PaymentProvider,
     StaffPayMethod,
} from '../collections/payment-methods/constants'
export type { GuestPayments } from '../logic/guest-payments'
export type { CheckoutPaymentStatus } from '../collections/checkout-payments/constants'
export type { ExchangeRateSource } from '../collections/exchange-rates/constants'
import type { ExchangeRateSource } from '../collections/exchange-rates/constants'
import type { RateStatus } from '../logic/exchange-rate'
export type { RateStatus } from '../logic/exchange-rate'

/** Errors and form results */
export type { PaymentMethodsErrorCode, PaymentMethodsFormState } from '../validation/errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { AbaPaywayField, AbaPaywayInput } from '../validation/payment-method.schema'

/** Settings → Payments: what the page shows of the ABA PayWay row (never the key) */
export type AbaPaywayView = {
     merchantId: string
     /** A key is saved (and readable) */
     hasKey: boolean
     sandbox: boolean
     active: boolean
     check: { at: string; ok: boolean; message: string } | null
}

/** A row of a branch's exchange rates (Settings → Payments). `id` null: the rate set at branch setup */
export type ExchangeRateRow = {
     id: number | null
     rate: number
     activeFrom: string | null
     source: ExchangeRateSource
     marketRate: number | null
     /** scheduled (starts later) · inUse (the latest started) · earlier */
     status: RateStatus
}
