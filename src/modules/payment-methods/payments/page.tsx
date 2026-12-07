import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { SettingsHeader } from '@/modules/settings'
import { getOrgContext, getPublicOrigin } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { loadAbaView } from './data'
import { AbaPaywaySettings } from './form'

export async function paymentMethodsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('paymentMethods')
     return { title: m.meta.title }
}

/** Where ABA PayWay confirms a guest's payment (Module 4) */
export const ABA_CALLBACK_PATH = '/payway/callback'

/**
 * /settings/payments — online payment (Module 4, decided 2026-12-07): the restaurant's own ABA
 * PayWay account. Guests then pay their bill with ABA Mobile or any KHQR bank app; the money goes
 * straight to the restaurant. Owner / admin edit; others don't see the page.
 */
export async function PaymentMethodsPage() {
     const { payload, organization, canSetUp, staffMode } = await getOrgContext()
     if (staffMode || !canSetUp) redirect(APP_ROUTES.settingsProfile)
     const { m } = await getTranslations('paymentMethods')
     const origin = await getPublicOrigin()
     const view = await loadAbaView(payload, organization.id)

     return (
          <TranslationsProvider namespaces={['paymentMethods']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader active="payments" title={m.title} subtitle={m.intro} />
                    <AbaPaywaySettings
                         key={`${view?.merchantId}:${view?.sandbox}:${view?.check?.at}`}
                         view={view}
                         callbackUrl={new URL(ABA_CALLBACK_PATH, origin).toString()}
                         domain={new URL(origin).host}
                         canEdit={canSetUp}
                    />
               </div>
          </TranslationsProvider>
     )
}
