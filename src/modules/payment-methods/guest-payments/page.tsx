import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { guestPaymentsOf, posPaymentsOf } from '../logic/guest-payments'
import { abaIsOn } from '../server/aba-payway'
import { GuestPaymentsGrid } from './grid'

export async function guestPaymentsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('paymentMethods')
     return { title: m.guests.title }
}

/**
 * /payments (sidebar → Payments, decided 2026-12-08): a card per payment method and where it can be
 * used — the guest menu (their bill) and the POS — each on / off (the same cards are in Settings →
 * Payments, with the ABA PayWay keys).
 * Owner / admin edit.
 */
export async function GuestPaymentsPage() {
     const { payload, organization, canSetUp, staffMode } = await getOrgContext()
     if (staffMode || !canSetUp) redirect(APP_ROUTES.settingsProfile)
     const { m } = await getTranslations('paymentMethods')
     const { choiceNames: methods } = (await getTranslations('billing')).m.guest

     return (
          <TranslationsProvider namespaces={['paymentMethods']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <div>
                         <h2 className="text-lg font-bold text-ink">{m.guests.title}</h2>
                         <p className="mt-1 max-w-xl text-sm text-ink-3">{m.guests.note}</p>
                    </div>
                    <GuestPaymentsGrid
                         switches={{
                              guest: guestPaymentsOf(organization),
                              pos: posPaymentsOf(organization),
                         }}
                         abaOn={await abaIsOn(payload, organization.id)}
                         names={methods}
                         canEdit={canSetUp}
                    />
               </div>
          </TranslationsProvider>
     )
}
