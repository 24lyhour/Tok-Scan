/** payment-methods data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { PaymentMethods } from './payment-methods/collection'
import { CheckoutPayments } from './checkout-payments/collection'
import { ExchangeRates } from './exchange-rates/collection'

export const paymentMethodsCollections: CollectionConfig[] = [
     PaymentMethods,
     CheckoutPayments,
     ExchangeRates,
]

/** Organization-wide: the multi-tenant plugin adds `tenant` and scopes every read and write. */
export const paymentMethodsTenantScoped = {
     'payment-methods': {},
     'checkout-payments': {},
     'exchange-rates': {},
}

export { PaymentMethods, CheckoutPayments, ExchangeRates }
