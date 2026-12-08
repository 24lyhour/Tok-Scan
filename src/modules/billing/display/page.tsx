import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { organizationProfileOf } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { isTillCode } from '@/shared/lib/customer-feed'

import { CustomerDisplay } from './components/customer-display'
import { loadCustomerDisplay } from './data'

export async function customerDisplayMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.display.metaTitle, robots: { index: false } }
}

/**
 * /display?till=K7P2QX — a till's customer display (Module 4 spec §4b, decided 2026-12-08): a
 * screen facing the customer at this branch's counter — the computer's second monitor (opened from
 * the POS) or a tablet (paired by the POS's Customer display code). The order as the cashier rings
 * it up, the total, ABA's QR while a payment waits, "Thank you" once paid; welcome when idle. No
 * till: the branch's till that changed last. On a device signed in as the owner or a cashier (who
 * may take payments).
 */
export async function CustomerDisplayPage({
     searchParams,
}: {
     searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
     const { payload, organization, outlet, can, staffMode, member } = await getOrgContext()
     if (staffMode && !member) redirect(APP_ROUTES.staffSignIn)
     if (!can.processPayments) redirect(staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)

     const { till: param } = await searchParams
     const till = isTillCode(param) ? param : null
     const state = await loadCustomerDisplay(payload, {
          organizationId: organization.id,
          outletId: outlet.id,
          till,
     })
     return (
          <TranslationsProvider namespaces={['billing']}>
               <CustomerDisplay
                    initial={state}
                    restaurant={organization.name}
                    branch={outlet.name}
                    logoUrl={organizationProfileOf(organization).logoUrl}
                    outlet={outlet.id}
                    till={till}
               />
          </TranslationsProvider>
     )
}
