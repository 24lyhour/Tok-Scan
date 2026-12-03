import { Wallet } from 'lucide-react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import type { BillingContent } from '@/i18n/en/billing'
import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDate, formatTime, interpolate, plural } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import { BillingTabs } from '../components/billing-tabs'
import { differenceKind } from '../logic/drawer'
import { CloseDrawerButton } from './components/close-drawer-button'
import { DIFFERENCE_TONE, money, signedMoney } from './components/drawer-ui'
import { MovementButton } from './components/movement-button'
import { OpenDrawerButton } from './components/open-drawer-button'
import { type ClosedDrawer, loadClosedDrawers, loadOpenDrawer, type OpenDrawer } from './data'

export async function cashDrawerMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.drawer.metaTitle }
}

const timeOf = (iso: string, locale: Locale) =>
     formatTime(clockAtRestaurant(new Date(iso)).time, locale)

/**
 * /billing/drawer — the branch's cash drawer (Module 3 spec §4, guide p.14 "Drawer: $412.50"):
 * open it with a float; while open, what should be in it (float + cash sales + pay ins − pay
 * outs), Pay in / out, Close (count → Even / Over / Short); below, the last closed drawers. The
 * owner, or staff who may take payments. Updates every 10 s.
 */
export async function CashDrawerPage() {
     const ctx = await getOrgContext()
     if (ctx.staffMode && !ctx.member) redirect(APP_ROUTES.staffSignIn)
     if (!ctx.can.processPayments) {
          redirect(ctx.staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)
     }
     const { m, locale } = await getTranslations('billing')
     const copy = m.drawer
     const [open, closed] = await Promise.all([loadOpenDrawer(ctx), loadClosedDrawers(ctx)])
     const rate = ctx.outlet.currency?.exchangeRate ?? 0

     return (
          <TranslationsProvider namespaces={['billing']}>
               <LiveRefresh />
               <div className="space-y-5">
                    <BillingTabs active="drawer" />
                    <p className="max-w-3xl text-sm text-ink-2">{copy.intro}</p>
                    {open ? (
                         <OpenDrawerCard drawer={open} rate={rate} locale={locale} copy={copy} />
                    ) : (
                         <section
                              aria-labelledby="drawer-closed"
                              className="flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-white p-5"
                         >
                              <span className="flex size-12 items-center justify-center rounded-2xl bg-paper text-ink-2">
                                   <Wallet aria-hidden className="size-6" />
                              </span>
                              <div className="min-w-0 flex-1">
                                   <h2 id="drawer-closed" className="font-semibold text-ink">
                                        {copy.closedTitle}
                                   </h2>
                                   <p className="text-sm text-ink-2">{copy.closedBody}</p>
                              </div>
                              <OpenDrawerButton />
                         </section>
                    )}
                    <History drawers={closed} locale={locale} copy={copy} />
               </div>
          </TranslationsProvider>
     )
}

type DrawerCopy = BillingContent['drawer']

/** The open drawer: totals, Pay in / out, Close, and its pay ins and outs */
function OpenDrawerCard({
     drawer,
     rate,
     locale,
     copy,
}: {
     drawer: OpenDrawer
     rate: number
     locale: Locale
     copy: DrawerCopy
}) {
     const { totals } = drawer
     const stats = [
          [copy.floatLabel, totals.float, null],
          [copy.cashSales, totals.cashSales, plural(locale, drawer.sales, copy.salesCount)],
          [copy.payIns, totals.payIns, null],
          [copy.payOuts, totals.payOuts, null],
          [copy.refunds, totals.refunds, null],
     ] as const
     return (
          <section
               aria-labelledby="drawer-open"
               className="space-y-5 rounded-3xl border border-line bg-white p-5"
          >
               <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                         <h2 id="drawer-open" className="text-lg font-bold text-ink">
                              {copy.metaTitle}
                         </h2>
                         <p className="text-sm text-ink-2">
                              {interpolate(copy.openSince, {
                                   time: timeOf(drawer.openedAt, locale),
                                   name: drawer.openedBy,
                              })}
                         </p>
                    </div>
                    <MovementButton />
                    <CloseDrawerButton
                         drawerId={drawer.id}
                         expected={totals.expected}
                         rate={rate}
                    />
               </div>

               <dl className="tabular grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                    {stats.map(([label, value, sub]) => (
                         <div key={label} className="rounded-2xl border border-line px-4 py-3">
                              <dt className="text-xs text-ink-3">{label}</dt>
                              <dd className="text-lg font-semibold text-ink">
                                   {money(value)}
                                   {sub && (
                                        <span className="block text-xs font-normal text-ink-2">
                                             {sub}
                                        </span>
                                   )}
                              </dd>
                         </div>
                    ))}
                    <div className="rounded-2xl bg-brand-700 px-4 py-3 text-white">
                         <dt className="text-xs text-white/80">{copy.expected}</dt>
                         <dd className="text-2xl font-bold">{money(totals.expected)}</dd>
                    </div>
               </dl>

               <div>
                    <h3 className="mb-2 text-sm font-semibold text-ink">{copy.movements}</h3>
                    {drawer.movements.length ? (
                         <div className="overflow-x-auto">
                              <table aria-label={copy.movements} className="w-full text-sm">
                                   <thead>
                                        <tr className="border-b border-line text-left text-xs text-ink-3">
                                             <th className="py-2 font-medium">
                                                  {copy.columns.time}
                                             </th>
                                             <th className="py-2 font-medium">
                                                  {copy.columns.kind}
                                             </th>
                                             <th className="py-2 text-right font-medium">
                                                  {copy.columns.amount}
                                             </th>
                                             <th className="py-2 pl-4 font-medium">
                                                  {copy.columns.reason}
                                             </th>
                                             <th className="py-2 font-medium">{copy.columns.by}</th>
                                        </tr>
                                   </thead>
                                   <tbody>
                                        {drawer.movements.map((mv, i) => (
                                             <tr
                                                  key={i}
                                                  className="border-b border-line last:border-0"
                                             >
                                                  <td className="tabular py-2">
                                                       {timeOf(mv.at, locale)}
                                                  </td>
                                                  <td className="py-2">{copy.kinds[mv.kind]}</td>
                                                  <td
                                                       className={cn(
                                                            'tabular py-2 text-right font-medium',
                                                            mv.kind === 'out'
                                                                 ? 'text-error'
                                                                 : 'text-brand-700',
                                                       )}
                                                  >
                                                       {signedMoney(
                                                            mv.kind === 'out'
                                                                 ? -mv.amount
                                                                 : mv.amount,
                                                       )}
                                                  </td>
                                                  <td className="py-2 pl-4 text-ink">
                                                       {mv.reason}
                                                  </td>
                                                  <td className="py-2 text-ink-2">{mv.by}</td>
                                             </tr>
                                        ))}
                                   </tbody>
                              </table>
                         </div>
                    ) : (
                         <p className="text-sm text-ink-2">{copy.noMovements}</p>
                    )}
               </div>
          </section>
     )
}

/** The last closed drawers: when, who, float, expected, counted, Even / Over / Short */
function History({
     drawers,
     locale,
     copy,
}: {
     drawers: ClosedDrawer[]
     locale: Locale
     copy: DrawerCopy
}) {
     const cols = copy.historyColumns
     return (
          <section
               aria-labelledby="drawer-history"
               className="rounded-3xl border border-line bg-white"
          >
               <h2
                    id="drawer-history"
                    className="border-b border-line px-4 py-3 font-semibold text-ink"
               >
                    {copy.history}
               </h2>
               {drawers.length ? (
                    <div className="overflow-x-auto">
                         <table aria-labelledby="drawer-history" className="w-full text-sm">
                              <thead>
                                   <tr className="border-b border-line bg-paper/60 text-left text-xs text-ink-3">
                                        <th className="px-4 py-2 font-medium">{cols.opened}</th>
                                        <th className="px-4 py-2 font-medium">{cols.closed}</th>
                                        <th className="px-4 py-2 font-medium">{cols.by}</th>
                                        <th className="px-4 py-2 text-right font-medium">
                                             {cols.float}
                                        </th>
                                        <th className="px-4 py-2 text-right font-medium">
                                             {cols.expected}
                                        </th>
                                        <th className="px-4 py-2 text-right font-medium">
                                             {cols.counted}
                                        </th>
                                        <th className="px-4 py-2 font-medium">{cols.difference}</th>
                                   </tr>
                              </thead>
                              <tbody>
                                   {drawers.map((d) => {
                                        const difference = d.difference ?? 0
                                        const kind = differenceKind(difference)
                                        return (
                                             <tr
                                                  key={d.id}
                                                  className="border-b border-line last:border-0"
                                             >
                                                  <td className="tabular px-4 py-2 whitespace-nowrap">
                                                       {formatDate(d.openedAt, locale)} ·{' '}
                                                       {timeOf(d.openedAt, locale)}
                                                  </td>
                                                  <td className="tabular px-4 py-2">
                                                       {d.closedAt
                                                            ? timeOf(d.closedAt, locale)
                                                            : ''}
                                                  </td>
                                                  <td className="px-4 py-2">{d.closedBy}</td>
                                                  <td className="tabular px-4 py-2 text-right">
                                                       {money(d.float)}
                                                  </td>
                                                  <td className="tabular px-4 py-2 text-right">
                                                       {money(d.expected ?? 0)}
                                                  </td>
                                                  <td className="tabular px-4 py-2 text-right">
                                                       {money(d.counted ?? 0)}
                                                  </td>
                                                  <td className="px-4 py-2">
                                                       <span
                                                            className={cn(
                                                                 'tabular inline-block rounded-full px-2 py-0.5 text-xs font-semibold',
                                                                 DIFFERENCE_TONE[kind],
                                                            )}
                                                       >
                                                            {copy.diff[kind]}
                                                            {difference !== 0 &&
                                                                 ` ${signedMoney(difference)}`}
                                                       </span>
                                                       {d.note && (
                                                            <span className="block text-xs text-ink-2">
                                                                 {d.note}
                                                            </span>
                                                       )}
                                                  </td>
                                             </tr>
                                        )
                                   })}
                              </tbody>
                         </table>
                    </div>
               ) : (
                    <p className="px-4 py-6 text-sm text-ink-2">{copy.noHistory}</p>
               )}
          </section>
     )
}
