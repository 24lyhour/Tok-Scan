/** payment-methods data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { PaymentMethods } from './payment-methods/collection'
import { CheckoutPayments } from './checkout-payments/collection'

export const paymentMethodsCollections: CollectionConfig[] = [PaymentMethods, CheckoutPayments]

/** Organization-wide: the multi-tenant plugin adds `tenant` and scopes every read and write. */
export const paymentMethodsTenantScoped = { 'payment-methods': {}, 'checkout-payments': {} }

export { PaymentMethods, CheckoutPayments }
