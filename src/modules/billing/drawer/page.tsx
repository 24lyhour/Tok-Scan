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
import type { CashCurrency } from '../collections/cash-movements/constants'
import type { CurrencyTotals } from '../logic/drawer'
import { cashPair, DIFFERENCE_TONE, money, signedMoney } from './components/drawer-ui'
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
 * outs) — dollars and Riel each on their own — Pay in / out, Close (count → Even / Over / Short
 * per currency); below, the last closed drawers. The owner, or staff who may take payments.
 * Updates every 10 s.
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

     return (
          <TranslationsProvider namespaces={['billing']}>
               <LiveRefresh />
               <div className="space-y-5">
                    <BillingTabs active="drawer" />
                    <p className="max-w-3xl text-sm text-ink-2">{copy.intro}</p>
                    {open ? (
                         <OpenDrawerCard drawer={open} locale={locale} copy={copy} />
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

/** One currency's totals: float, cash sales, pay ins / outs, (refunds), then what it should hold */
function Ledger({
     currency,
     totals,
     sub,
     copy,
}: {
     currency: CashCurrency
     totals: CurrencyTotals
     /** Under the cash sales: how many payments */
     sub?: string
     copy: DrawerCopy
}) {
     const stats: [string, number, string | undefined][] = [
          [copy.floatLabel, totals.float, undefined],
          [copy.cashSales, totals.cashSales, sub],
          [copy.payIns, totals.payIns, undefined],
          [copy.payOuts, totals.payOuts, undefined],
     ]
     // Cash refunds are given in dollars
     if (currency === 'USD') stats.push([copy.refunds, totals.refunds, undefined])
     const label = currency === 'USD' ? copy.dollars : copy.riel
     return (
          <div>
               <h3 className="mb-2 text-sm font-semibold text-ink">{label}</h3>
               <dl
                    aria-label={label}
                    className={cn(
                         'tabular grid gap-3 sm:grid-cols-2',
                         currency === 'USD' ? 'lg:grid-cols-6' : 'lg:grid-cols-5',
                    )}
               >
                    {stats.map(([name, value, note]) => (
                         <div key={name} className="rounded-2xl border border-line px-4 py-3">
                              <dt className="text-xs text-ink-3">{name}</dt>
                              <dd className="text-lg font-semibold text-ink">
                                   {money(value, currency)}
                                   {note && (
                                        <span className="block text-xs font-normal text-ink-2">
                                             {note}
                                        </span>
                                   )}
                              </dd>
                         </div>
                    ))}
                    <div className="rounded-2xl bg-brand-700 px-4 py-3 text-white">
                         <dt className="text-xs text-white/80">{copy.expected}</dt>
                         <dd className="text-2xl font-bold">{money(totals.expected, currency)}</dd>
                    </div>
               </dl>
          </div>
     )
}

/** The open drawer: totals (dollars, Riel), Pay in / out, Close, and its pay ins and outs */
function OpenDrawerCard({
     drawer,
     locale,
     copy,
}: {
     drawer: OpenDrawer
     locale: Locale
     copy: DrawerCopy
}) {
     const { totals } = drawer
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
                         expected={{ usd: totals.expected, khr: totals.khr.expected }}
                    />
               </div>

               <Ledger
                    currency="USD"
                    totals={totals}
                    sub={plural(locale, drawer.sales, copy.salesCount)}
                    copy={copy}
               />
               <Ledger currency="KHR" totals={totals.khr} copy={copy} />

               <div>
                    <h3 className="mb-2 text-sm font-semibold text-ink">{copy.payments}</h3>
                    {drawer.payments.length ? (
                         <div className="overflow-x-auto">
                              <table aria-label={copy.payments} className="tabular w-full text-sm">
                                   <thead>
                                        <tr className="border-b border-line text-left text-xs text-ink-3">
                                             <th className="py-2 font-medium">
                                                  {copy.columns.time}
                                             </th>
                                             <th className="py-2 font-medium">
                                                  {copy.paymentColumns.invoice}
                                             </th>
                                             <th className="py-2 text-right font-medium">
                                                  {copy.paymentColumns.total}
                                             </th>
                                             <th className="py-2 text-right font-medium">
                                                  {copy.paymentColumns.received}
                                             </th>
                                             <th className="py-2 text-right font-medium">
                                                  {copy.paymentColumns.change}
                                             </th>
                                             <th className="py-2 pl-4 font-medium">
                                                  {copy.columns.by}
                                             </th>
                                        </tr>
                                   </thead>
                                   <tbody>
                                        {drawer.payments.map((p, i) => (
                                             <tr
                                                  key={i}
                                                  className="border-b border-line last:border-0"
                                             >
                                                  <td className="py-2">{timeOf(p.at, locale)}</td>
                                                  <td className="py-2">{p.invoice}</td>
                                                  <td className="py-2 text-right">
                                                       {money(p.amount)}
                                                  </td>
                                                  <td className="py-2 text-right text-brand-700">
                                                       +{cashPair(p.received, p.receivedKhr)}
                                                  </td>
                                                  <td className="py-2 text-right text-error">
                                                       {p.change > 0 || p.changeKhr > 0
                                                            ? `−${cashPair(p.change, p.changeKhr)}`
                                                            : copy.noChange}
                                                  </td>
                                                  <td className="py-2 pl-4 text-ink-2">{p.by}</td>
                                             </tr>
                                        ))}
                                   </tbody>
                              </table>
                         </div>
                    ) : (
                         <p className="text-sm text-ink-2">{copy.noPayments}</p>
                    )}
               </div>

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
                                                            mv.currency,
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

/**
 * The last closed drawers: when, who, float, expected, counted, Even / Over / Short — per currency
 * (closed before Riel was kept apart: one total)
 */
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
                                        const split = d.expectedKhr != null
                                        const chips: [CashCurrency, number][] = split
                                             ? [
                                                    ['USD', d.difference ?? 0],
                                                    ['KHR', d.differenceKhr ?? 0],
                                               ]
                                             : [['USD', d.difference ?? 0]]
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
                                                       {cashPair(d.float, d.floatKhr)}
                                                  </td>
                                                  <td className="tabular px-4 py-2 text-right">
                                                       {cashPair(d.expected ?? 0, d.expectedKhr)}
                                                  </td>
                                                  <td className="tabular px-4 py-2 text-right">
                                                       {split
                                                            ? cashPair(d.counted ?? 0, d.countedKhr)
                                                            : money(d.counted ?? 0)}
                                                  </td>
                                                  <td className="px-4 py-2">
                                                       <span className="flex flex-wrap gap-1">
                                                            {chips.map(([currency, difference]) => {
                                                                 const kind =
                                                                      differenceKind(difference)
                                                                 return (
                                                                      <span
                                                                           key={currency}
                                                                           className={cn(
                                                                                'tabular inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                                                                                DIFFERENCE_TONE[
                                                                                     kind
                                                                                ],
                                                                           )}
                                                                      >
                                                                           {split &&
                                                                                `${currency === 'USD' ? copy.dollars : copy.riel} · `}
                                                                           {copy.diff[kind]}
                                                                           {difference !== 0 &&
                                                                                ` ${signedMoney(difference, currency)}`}
                                                                      </span>
                                                                 )
                                                            })}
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
