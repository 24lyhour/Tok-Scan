import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { BillingTabs } from '../components/billing-tabs'
import { loadOpenDrawer } from '../drawer/data'
import { DrawerBar } from './components/drawer-bar'
import { PaidToday } from './components/paid-today'
import { loadPaidToday } from './data'

export async function billingMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.desk.metaTitle }
}

/**
 * /billing — today's paid invoices (Module 3): invoice, table, total, method, time, and Refund 🛡
 * (a manager's PIN on a staff device), the cash drawer on top. Payment itself is taken on the POS (`/pos`). The owner, or
 * staff who may take payments. Updates every 10 s.
 */
export async function BillingPage() {
     const ctx = await getOrgContext()
     if (ctx.staffMode && !ctx.member) redirect(APP_ROUTES.staffSignIn)
     if (!ctx.can.processPayments) {
          redirect(ctx.staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)
     }
     const { m, locale } = await getTranslations('billing')
     const [paid, drawer] = await Promise.all([loadPaidToday(ctx), loadOpenDrawer(ctx)])

     return (
          <TranslationsProvider namespaces={['billing']}>
               <LiveRefresh />
               <div className="space-y-5">
                    <BillingTabs active="pay" />
                    <p className="max-w-3xl text-sm text-ink-2">{m.desk.intro}</p>
                    {/* A cash refund comes out of the drawer */}
                    <DrawerBar drawer={drawer} locale={locale} copy={m.desk} />
                    <PaidToday
                         paid={paid}
                         locale={locale}
                         staffMode={ctx.staffMode}
                         copy={m.desk}
                         methods={m.methods}
                         takeaway={m.pos.takeaway}
                         dining={m.pos.saleType.dining}
                         receiptLabel={m.receipt.reprint}
                    />
               </div>
          </TranslationsProvider>
     )
}
