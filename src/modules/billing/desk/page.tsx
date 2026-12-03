import { BellRing } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { Note } from '@/shared/components/ui/note'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, formatTime, interpolate, plural, usdToKhr } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import { BillingTabs } from '../components/billing-tabs'
import { loadOpenDrawer } from '../drawer/data'
import { CashPanel } from './components/cash-panel'
import { DrawerBar } from './components/drawer-bar'
import { loadDesk } from './data'

export async function billingMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.desk.metaTitle }
}

/**
 * /billing — take payment (Module 3, guide p.11 + p.14): the tables to pay (bill requested
 * first), the chosen table's bill, cash with change in USD and Riel; paying closes the table.
 * Today's paid invoices below; on top, the cash drawer (cash only while it is open). The owner, or
 * staff who may take payments. Updates every 10 s.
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
     const visit = Number((await searchParams).visit)
     const [{ tables, bill, paid, rate }, drawer] = await Promise.all([
          loadDesk(ctx, Number.isInteger(visit) && visit > 0 ? visit : null, locale),
          loadOpenDrawer(ctx),
     ])
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const time = (iso: string) => formatTime(clockAtRestaurant(new Date(iso)).time, locale)
     const tableName = (label: string) => interpolate(copy.table, { label })

     return (
          <TranslationsProvider namespaces={['billing']}>
               <LiveRefresh />
               <div className="space-y-5">
                    <BillingTabs active="pay" />
                    <p className="max-w-3xl text-sm text-ink-2">{copy.intro}</p>
                    <DrawerBar drawer={drawer} locale={locale} copy={copy} />

                    <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
                         <section
                              aria-labelledby="pay-tables"
                              className="self-start rounded-3xl border border-line bg-white"
                         >
                              <h2
                                   id="pay-tables"
                                   className="border-b border-line px-4 py-3 font-semibold text-ink"
                              >
                                   {copy.tables}
                              </h2>
                              {tables.length ? (
                                   <ul className="divide-y divide-line">
                                        {tables.map((t) => {
                                             const current = bill?.sessionId === t.sessionId
                                             return (
                                                  <li key={t.sessionId}>
                                                       <Link
                                                            href={`${APP_ROUTES.billing}?visit=${t.sessionId}`}
                                                            aria-current={current || undefined}
                                                            className={cn(
                                                                 'flex items-center gap-3 px-4 py-3 hover:bg-paper',
                                                                 current && 'bg-brand-50',
                                                            )}
                                                       >
                                                            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-sm font-bold text-white">
                                                                 {t.label}
                                                            </span>
                                                            <span className="min-w-0 flex-1 text-sm">
                                                                 <span className="block font-semibold text-ink">
                                                                      {tableName(t.label)}
                                                                 </span>
                                                                 <span className="block text-xs text-ink-2">
                                                                      {plural(
                                                                           locale,
                                                                           t.orders,
                                                                           copy.orders,
                                                                      )}{' '}
                                                                      · {money(t.total)}
                                                                 </span>
                                                            </span>
                                                            <span
                                                                 className={cn(
                                                                      'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold',
                                                                      t.requested
                                                                           ? 'bg-saffron-100 text-ink'
                                                                           : 'bg-paper text-ink-2',
                                                                 )}
                                                            >
                                                                 {t.requested
                                                                      ? copy.requested
                                                                      : copy.dining}
                                                            </span>
                                                       </Link>
                                                  </li>
                                             )
                                        })}
                                   </ul>
                              ) : (
                                   <p className="px-4 py-6 text-sm text-ink-2">{copy.none}</p>
                              )}
                         </section>

                         <section
                              aria-labelledby="pay-bill"
                              className="rounded-3xl border border-line bg-white p-5"
                         >
                              {bill ? (
                                   <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
                                        <div className="space-y-4">
                                             <div className="flex flex-wrap items-center gap-2">
                                                  <h2
                                                       id="pay-bill"
                                                       className="text-lg font-bold text-ink"
                                                  >
                                                       {interpolate(copy.bill, {
                                                            table: tableName(bill.label),
                                                       })}
                                                  </h2>
                                                  {bill.requested && (
                                                       <span className="inline-flex items-center gap-1 rounded-full bg-saffron-100 px-2.5 py-0.5 text-xs font-semibold text-ink">
                                                            <BellRing
                                                                 aria-hidden
                                                                 className="size-3.5"
                                                            />
                                                            {copy.requested}
                                                       </span>
                                                  )}
                                             </div>
                                             <p className="tabular text-xs text-ink-3">
                                                  {bill.orderNumbers.join(' · ')}
                                             </p>
                                             {bill.lines.length > 0 && (
                                                  <table
                                                       aria-label={interpolate(copy.bill, {
                                                            table: tableName(bill.label),
                                                       })}
                                                       className="w-full text-sm"
                                                  >
                                                       <thead>
                                                            <tr className="border-b border-line text-left text-xs text-ink-3">
                                                                 <th className="py-2 font-medium">
                                                                      {copy.item}
                                                                 </th>
                                                                 <th className="py-2 text-right font-medium">
                                                                      {copy.qty}
                                                                 </th>
                                                                 <th className="py-2 text-right font-medium">
                                                                      {copy.amount}
                                                                 </th>
                                                            </tr>
                                                       </thead>
                                                       <tbody>
                                                            {bill.lines.map((line, i) => (
                                                                 <tr
                                                                      key={i}
                                                                      className="border-b border-line last:border-0"
                                                                 >
                                                                      <td className="py-2 text-ink">
                                                                           {line.name}
                                                                           {line.options.length >
                                                                                0 && (
                                                                                <span className="block text-xs text-ink-2">
                                                                                     {line.options.join(
                                                                                          ' · ',
                                                                                     )}
                                                                                </span>
                                                                           )}
                                                                      </td>
                                                                      <td className="tabular py-2 text-right">
                                                                           {line.quantity}
                                                                      </td>
                                                                      <td className="tabular py-2 text-right">
                                                                           {money(line.amount)}
                                                                      </td>
                                                                 </tr>
                                                            ))}
                                                       </tbody>
                                                  </table>
                                             )}
                                             <dl className="tabular space-y-1.5 border-t border-line pt-3 text-sm">
                                                  {(
                                                       [
                                                            [copy.subtotal, bill.totals.subtotal],
                                                            [
                                                                 copy.serviceCharge,
                                                                 bill.totals.serviceCharge,
                                                            ],
                                                            [copy.vat, bill.totals.vat],
                                                       ] as const
                                                  ).map(([label, value]) => (
                                                       <div
                                                            key={label}
                                                            className="flex justify-between text-ink-2"
                                                       >
                                                            <dt>{label}</dt>
                                                            <dd>{money(value)}</dd>
                                                       </div>
                                                  ))}
                                                  <div className="flex items-baseline justify-between pt-1 text-lg font-bold text-ink">
                                                       <dt>{copy.total}</dt>
                                                       <dd className="text-right">
                                                            {money(bill.totals.total)}
                                                            {rate > 0 && (
                                                                 <span className="block text-xs font-medium text-ink-2">
                                                                      {interpolate(copy.riel, {
                                                                           amount: formatMoney(
                                                                                usdToKhr(
                                                                                     bill.totals
                                                                                          .total,
                                                                                     rate,
                                                                                ),
                                                                                'KHR',
                                                                           ),
                                                                      })}
                                                                 </span>
                                                            )}
                                                       </dd>
                                                  </div>
                                             </dl>
                                        </div>
                                        {bill.state === 'ok' && !drawer ? (
                                             // Cash goes into the open drawer (Module 3 spec §4)
                                             <Note>{m.errors.drawerClosed}</Note>
                                        ) : bill.state === 'ok' ? (
                                             <CashPanel
                                                  key={bill.sessionId}
                                                  sessionId={bill.sessionId}
                                                  total={bill.totals.total}
                                                  rate={rate}
                                             />
                                        ) : (
                                             <Note>
                                                  {bill.state === 'inProgress'
                                                       ? copy.notReady
                                                       : copy.nothing}
                                             </Note>
                                        )}
                                   </div>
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

                    <section
                         aria-labelledby="paid-today"
                         className="rounded-3xl border border-line bg-white"
                    >
                         <h2
                              id="paid-today"
                              className="border-b border-line px-4 py-3 font-semibold text-ink"
                         >
                              {copy.paidToday}
                         </h2>
                         {paid.length ? (
                              <div className="overflow-x-auto">
                                   <table aria-labelledby="paid-today" className="w-full text-sm">
                                        <thead>
                                             <tr className="border-b border-line bg-paper/60 text-left text-xs text-ink-3">
                                                  <th className="px-4 py-2 font-medium">
                                                       {copy.columns.invoice}
                                                  </th>
                                                  <th className="px-4 py-2 font-medium">
                                                       {copy.columns.table}
                                                  </th>
                                                  <th className="px-4 py-2 text-right font-medium">
                                                       {copy.columns.total}
                                                  </th>
                                                  <th className="px-4 py-2 font-medium">
                                                       {copy.columns.method}
                                                  </th>
                                                  <th className="px-4 py-2 font-medium">
                                                       {copy.columns.time}
                                                  </th>
                                             </tr>
                                        </thead>
                                        <tbody>
                                             {paid.map((inv) => (
                                                  <tr
                                                       key={inv.number}
                                                       className="border-b border-line last:border-0"
                                                  >
                                                       <td className="tabular px-4 py-2 font-medium text-ink">
                                                            {inv.number}
                                                       </td>
                                                       <td className="px-4 py-2">{inv.label}</td>
                                                       <td className="tabular px-4 py-2 text-right">
                                                            {money(inv.total)}
                                                       </td>
                                                       <td className="px-4 py-2">
                                                            {inv.method
                                                                 ? m.methods[inv.method]
                                                                 : ''}
                                                       </td>
                                                       <td className="tabular px-4 py-2">
                                                            {time(inv.paidAt)}
                                                       </td>
                                                  </tr>
                                             ))}
                                        </tbody>
                                   </table>
                              </div>
                         ) : (
                              <p className="px-4 py-6 text-sm text-ink-2">{copy.nonePaid}</p>
                         )}
                    </section>
                    <p className="text-xs text-ink-3">{copy.soon}</p>
               </div>
          </TranslationsProvider>
     )
}
