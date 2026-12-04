import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { BillingTabs } from '../components/billing-tabs'
import { PaymentsLedger } from './components/payments-ledger'
import { loadLedgerToday } from './data'

export async function counterTransactionsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.tabs.transactions }
}

/**
 * /billing/transactions — the counter's Transactions tab (decided 2026-12-04, guide p.12): today's
 * payments and refunds at this branch, a ledger (a refund is its own entry), each invoice opening
 * its receipt. The owner, or staff who may take payments. Updates every 10 s.
 */
export async function CounterTransactionsPage() {
     const ctx = await getOrgContext()
     if (ctx.staffMode && !ctx.member) redirect(APP_ROUTES.staffSignIn)
     if (!ctx.can.processPayments) {
          redirect(ctx.staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)
     }
     const [{ m }, rows] = await Promise.all([getTranslations('billing'), loadLedgerToday(ctx)])
     return (
          <TranslationsProvider namespaces={['billing']}>
               <LiveRefresh />
               <div className="space-y-5">
                    <BillingTabs active="transactions" />
                    <p className="max-w-3xl text-sm text-ink-2">{m.tabs.transactionsIntro}</p>
                    <PaymentsLedger rows={rows} />
               </div>
          </TranslationsProvider>
     )
}
