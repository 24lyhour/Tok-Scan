import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { CheckoutPaymentsWorkspace } from './components/checkout-payments-workspace'
import { loadCheckoutPayments } from './data'

export async function checkoutPaymentsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('paymentMethodsCheckoutPayments')
     return { title: m.meta.title }
}

/** /checkout-payments — the organization's checkout payments: list, add, delete. */
export async function CheckoutPaymentsPage() {
     const { payload, user, organization, canEdit } = await getOrgContext()
     const rows = await loadCheckoutPayments(payload, user, organization.id)
     return (
          <TranslationsProvider namespaces={['paymentMethodsCheckoutPayments']}>
               <CheckoutPaymentsWorkspace rows={rows} canEdit={canEdit} />
          </TranslationsProvider>
     )
}
