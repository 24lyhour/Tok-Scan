import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getNamespace } from '@/i18n/messages'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { BillingTabs } from '../components/billing-tabs'
import { loadOpenDrawer } from '../drawer/data'
import { BillView } from './components/bill-view'
import { DrawerBar } from './components/drawer-bar'
import { PaidToday } from './components/paid-today'
import { TablesList } from './components/tables-list'
import { loadDesk } from './data'

export async function billingMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.desk.metaTitle }
}

/**
 * /billing — take payment, the cashier POS (Module 3, guide p.11 + p.14): the tables to pay (bill
 * requested first), the chosen table's bill with its orders (Void 🛡), % Discount, and payment by
 * cash (change in USD and Riel) / KHQR / card / other; paying closes the table. Today's paid
 * invoices below (Refund 🛡); on top, the cash drawer (cash only while it is open). The owner, or
 * staff who may take payments; 🛡 actions ask a manager's PIN on a staff device. Updates every 10 s.
 */
export async function BillingPage({
     searchParams,
}: {
     searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
     const ctx = await getOrgContext()
     if (ctx.staffMode && !ctx.member) redirect(APP_ROUTES.staffSignIn)
     if (!ctx.can.processPayments) {
          redirect(ctx.staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)
     }
     const { m, locale } = await getTranslations('billing')
     const copy = m.desk
     const status = getNamespace(locale, 'ordering').staff.status
     const visit = Number((await searchParams).visit)
     const [{ tables, bill, paid, rate }, drawer] = await Promise.all([
          loadDesk(ctx, Number.isInteger(visit) && visit > 0 ? visit : null, locale),
          loadOpenDrawer(ctx),
     ])

     return (
          <TranslationsProvider namespaces={['billing']}>
               <LiveRefresh />
               <div className="space-y-5">
                    <BillingTabs active="pay" />
                    <p className="max-w-3xl text-sm text-ink-2">{copy.intro}</p>
                    <DrawerBar drawer={drawer} locale={locale} copy={copy} />

                    <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
                         <TablesList
                              tables={tables}
                              currentId={bill?.sessionId ?? null}
                              locale={locale}
                              copy={copy}
                         />
                         <section
                              aria-labelledby="pay-bill"
                              className="rounded-3xl border border-line bg-white p-5"
                         >
                              {bill ? (
                                   <BillView
                                        bill={bill}
                                        rate={rate}
                                        drawerOpen={drawer !== null}
                                        staffMode={ctx.staffMode}
                                        copy={copy}
                                        statusName={(s) => status[s]}
                                   />
                              ) : (
                                   <>
                                        <h2 id="pay-bill" className="sr-only">
                                             {copy.metaTitle}
                                        </h2>
                                        <p className="text-sm text-ink-2">{copy.pick}</p>
                                   </>
                              )}
                         </section>
                    </div>

                    <PaidToday
                         paid={paid}
                         locale={locale}
                         staffMode={ctx.staffMode}
                         copy={copy}
                         methods={m.methods}
                    />
               </div>
          </TranslationsProvider>
     )
}
