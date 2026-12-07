import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { PaymentMethodsWorkspace } from './components/payment-methods-workspace'
import { loadPaymentMethods } from './data'

export async function paymentMethodsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('paymentMethods')
     return { title: m.meta.title }
}

/** /payment-methods — the organization's payment methods: list, add, delete. */
export async function PaymentMethodsPage() {
     const { payload, user, organization, canEdit } = await getOrgContext()
     const rows = await loadPaymentMethods(payload, user, organization.id)
     return (
          <TranslationsProvider namespaces={['paymentMethods']}>
               <PaymentMethodsWorkspace rows={rows} canEdit={canEdit} />
          </TranslationsProvider>
     )
}
