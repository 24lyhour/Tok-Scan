import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { SettingsHeader } from '@/modules/settings'
import { SettingsSection } from '@/modules/settings/rules'
import { getOrgContext, getPublicOrigin } from '@/modules/tenancy'
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'

import { ExchangeRateForm } from '../exchange-rate/form'
import { GuestPaymentsGrid } from '../guest-payments/grid'
import { guestPaymentsOf, posPaymentsOf } from '../logic/guest-payments'
import { abaFakeMode } from '../server/aba-fake'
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
 * straight to the restaurant. Below: what guests can choose — the same cards as the sidebar's
 * Payments page. Owner / admin edit; others don't see the page.
 */
export async function PaymentMethodsPage() {
     const { payload, organization, outlet, canSetUp, staffMode } = await getOrgContext()
     if (staffMode || !canSetUp) redirect(APP_ROUTES.settingsProfile)
     const { m } = await getTranslations('paymentMethods')
     const { choiceNames: methods } = (await getTranslations('billing')).m.guest
     const origin = await getPublicOrigin()
     const view = await loadAbaView(payload, organization.id)

     return (
          <TranslationsProvider namespaces={['paymentMethods']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader active="payments" title={m.title} subtitle={m.intro} />
                    {abaFakeMode() && (
                         <p
                              role="note"
                              className="rounded-xl border border-dashed border-saffron-500 bg-saffron-50 p-3 text-sm text-ink"
                         >
                              {m.fakeOn}
                         </p>
                    )}
                    <AbaPaywaySettings
                         key={`${view?.merchantId}:${view?.sandbox}:${view?.check?.at}`}
                         view={view}
                         callbackUrl={new URL(ABA_CALLBACK_PATH, origin).toString()}
                         domain={new URL(origin).host}
                         canEdit={canSetUp}
                    />
                    <SettingsSection title={m.guests.title} note={m.guests.note}>
                         <GuestPaymentsGrid
                              switches={{
                                   guest: guestPaymentsOf(organization),
                                   pos: posPaymentsOf(organization),
                              }}
                              abaOn={view?.active ?? false}
                              names={methods}
                              canEdit={canSetUp}
                         />
                    </SettingsSection>
                    {/* The rate moves: set it here, per branch (decided 2026-12-09) */}
                    <SettingsSection
                         title={m.rate.title}
                         note={interpolate(m.rate.note, { branch: outlet.name })}
                    >
                         <ExchangeRateForm
                              outletId={outlet.id}
                              rate={outlet.currency?.exchangeRate ?? OUTLET_DEFAULTS.exchangeRate}
                              canEdit={canSetUp}
                         />
                    </SettingsSection>
               </div>
          </TranslationsProvider>
     )
}
