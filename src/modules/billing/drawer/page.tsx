import { Wallet } from 'lucide-react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import type { BillingContent } from '@/i18n/en/billing'
import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { type DrawerCurrencies, drawerCurrenciesOf, shownCurrencies } from '@/modules/tenancy/rules'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { PagedTable } from '@/shared/components/tok-scan-table'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDate, formatTime, interpolate, plural } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import type { CashCurrency } from '../collections/cash-movements/constants'
import { BillingTabs } from '../components/billing-tabs'
import { differenceKind } from '../logic/drawer'
import { CloseDrawerButton } from './components/close-drawer-button'
import { DrawerLedger } from './components/drawer-ledger'
import { cashPair, DIFFERENCE_TONE, money, signedMoney } from './components/drawer-ui'
import { MovementButton } from './components/movement-button'
import { OpenDrawerButton } from './components/open-drawer-button'
import {
     type ClosedDrawer,
     dayStartOf,
     loadCarryOver,
     loadClosedDrawers,
     loadOpenDrawer,
     loadOtherOpenDrawers,
     loadTodaysDrawers,
     type OpenDrawer,
} from './data'
import { TodayDrawersCard } from './components/today-drawers'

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
     const [open, others, closed, carry, today] = await Promise.all([
          loadOpenDrawer(ctx),
          loadOtherOpenDrawers(ctx),
          loadClosedDrawers(ctx),
          loadCarryOver(ctx),
          // The owner's close-out: every cashier's drawer today, with the totals
          ctx.can.viewReports ? loadTodaysDrawers(ctx) : null,
     ])
     const dayStart = dayStartOf(ctx)
     // The currencies this branch's drawer counts (Settings → Shifts & accounting)
     const on = drawerCurrenciesOf(ctx.outlet)

     return (
          <TranslationsProvider namespaces={['billing']}>
               <LiveRefresh />
               <div className="space-y-5">
                    <BillingTabs active="drawer" />
                    <p className="max-w-3xl text-sm text-ink-2">{copy.intro}</p>
                    {open ? (
                         <OpenDrawerCard
                              drawer={open}
                              locale={locale}
                              copy={copy}
                              stale={Date.parse(open.openedAt) < dayStart}
                              on={on}
                         />
                    ) : (
                         <section
                              aria-labelledby="drawer-closed"
                              className="space-y-4 rounded-3xl border border-line bg-white p-5"
                         >
                              <div className="flex flex-wrap items-center gap-4">
                                   <span className="flex size-12 items-center justify-center rounded-2xl bg-paper text-ink-2">
                                        <Wallet aria-hidden className="size-6" />
                                   </span>
                                   <div className="min-w-0 flex-1">
                                        <h2 id="drawer-closed" className="font-semibold text-ink">
                                             {copy.closedTitle}
                                        </h2>
                                        <p className="text-sm text-ink-2">{copy.closedBody}</p>
                                   </div>
                                   <OpenDrawerButton carry={carry} currencies={on} />
                              </div>
                              {/* A handover (decided 2026-12-04): go on with someone's open drawer */}
                              {others.length > 0 && (
                                   <div className="space-y-3 border-t border-line pt-4">
                                        <div>
                                             <h3 className="text-sm font-semibold text-ink">
                                                  {copy.handover}
                                             </h3>
                                             <p className="text-sm text-ink-2">
                                                  {copy.handoverHint}
                                             </p>
                                        </div>
                                        <ul className="flex flex-wrap gap-2">
                                             {others.map((d) => (
                                                  <li key={d.id}>
                                                       <CloseDrawerButton
                                                            drawerId={d.id}
                                                            expected={{
                                                                 usd: d.totals.expected,
                                                                 khr: d.totals.khr.expected,
                                                            }}
                                                            handoverFrom={d.openedBy}
                                                            currencies={on}
                                                       />
                                                  </li>
                                             ))}
                                        </ul>
                                   </div>
                              )}
                         </section>
                    )}
                    {ctx.can.viewReports && others.length > 0 && (
                         <OtherDrawers
                              drawers={others}
                              locale={locale}
                              copy={copy}
                              dayStart={dayStart}
                              on={on}
                         />
                    )}
                    {today && <TodayDrawersCard today={today} locale={locale} copy={copy} />}
                    <History drawers={closed} locale={locale} copy={copy} />
               </div>
          </TranslationsProvider>
     )
}

type DrawerCopy = BillingContent['drawer']

/**
 * Owner / managers: each cashier's open drawer (a drawer per cashier, decided 2026-12-04) — who,
 * since when, what it should hold — and Close for one left open (count its cash)
 */
function OtherDrawers({
     drawers,
     locale,
     copy,
     dayStart,
     on,
}: {
     drawers: OpenDrawer[]
     locale: Locale
     copy: DrawerCopy
     /** Opened before (still open from an earlier day): shown in red */
     dayStart: number
     on: DrawerCurrencies
}) {
     return (
          <section
               aria-labelledby="drawer-others"
               className="space-y-3 rounded-3xl border border-line bg-white p-5"
          >
               <div>
                    <h2 id="drawer-others" className="font-semibold text-ink">
                         {copy.others}
                    </h2>
                    <p className="text-sm text-ink-2">{copy.othersHint}</p>
               </div>
               <ul className="divide-y divide-line">
                    {drawers.map((d) => (
                         <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
                              <div className="min-w-0 flex-1">
                                   <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                                        {d.openedBy}
                                        {Date.parse(d.openedAt) < dayStart && (
                                             <StaleChip
                                                  openedAt={d.openedAt}
                                                  locale={locale}
                                                  copy={copy}
                                             />
                                        )}
                                   </p>
                                   <p className="text-sm text-ink-2">
                                        {interpolate(copy.openSince, {
                                             time: timeOf(d.openedAt, locale),
                                             name: plural(locale, d.sales, copy.salesCount),
                                        })}
                                   </p>
                              </div>
                              <p className="tabular text-right">
                                   <span className="block text-xs text-ink-3">{copy.expected}</span>
                                   <span className="font-bold text-ink">
                                        {cashPair(d.totals.expected, d.totals.khr.expected)}
                                   </span>
                              </p>
                              <CloseDrawerButton
                                   drawerId={d.id}
                                   expected={{ usd: d.totals.expected, khr: d.totals.khr.expected }}
                                   float={{ usd: d.totals.float, khr: d.totals.khr.float }}
                                   currencies={on}
                              />
                         </li>
                    ))}
               </ul>
          </section>
     )
}

/** The open drawer: totals (dollars, Riel), Pay in / out, Close, and its pay ins and outs */
function OpenDrawerCard({
     drawer,
     locale,
     copy,
     stale,
     on,
}: {
     drawer: OpenDrawer
     locale: Locale
     copy: DrawerCopy
     /** Still open from an earlier day: count and close it */
     stale: boolean
     /** The branch's drawer currencies */
     on: DrawerCurrencies
}) {
     const { totals } = drawer
     // One switched off still shows while this drawer holds some of it
     const shown = shownCurrencies(on, { usd: totals.expected, khr: totals.khr.expected })
     const sales = plural(locale, drawer.sales, copy.salesCount)
     return (
          <section
               aria-labelledby="drawer-open"
               className="space-y-5 rounded-3xl border border-line bg-white p-5"
          >
               <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                         <h2
                              id="drawer-open"
                              className="flex flex-wrap items-center gap-2 text-lg font-bold text-ink"
                         >
                              {copy.metaTitle}
                              {stale && (
                                   <StaleChip
                                        openedAt={drawer.openedAt}
                                        locale={locale}
                                        copy={copy}
                                   />
                              )}
                         </h2>
                         <p className="text-sm text-ink-2">
                              {interpolate(copy.openSince, {
                                   time: timeOf(drawer.openedAt, locale),
                                   name: drawer.openedBy,
                              })}
                              {drawer.continuedFromBy &&
                                   ` · ${interpolate(copy.continuedFrom, { name: drawer.continuedFromBy })}`}
                              {addedText(drawer) &&
                                   ` · ${interpolate(copy.addedAtHandover, { amount: addedText(drawer) })}`}
                         </p>
                    </div>
                    <MovementButton currencies={shown} />
                    <CloseDrawerButton
                         drawerId={drawer.id}
                         expected={{ usd: totals.expected, khr: totals.khr.expected }}
                         float={{ usd: totals.float, khr: totals.khr.float }}
                         currencies={on}
                    />
               </div>

               {shown.usd && (
                    <DrawerLedger currency="USD" totals={totals} sub={sales} copy={copy} />
               )}
               {shown.khr && (
                    <DrawerLedger
                         currency="KHR"
                         totals={totals.khr}
                         sub={shown.usd ? undefined : sales}
                         copy={copy}
                    />
               )}

               <div>
                    <h3 className="mb-2 text-sm font-semibold text-ink">{copy.payments}</h3>
                    {drawer.payments.length ? (
                         <PagedTable
                              ariaLabel={copy.payments}
                              tableClassName="tabular"
                              head={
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
                              }
                              rows={drawer.payments.map((p, i) => (
                                   <tr key={i} className="border-b border-line last:border-0">
                                        <td className="py-2">{timeOf(p.at, locale)}</td>
                                        <td className="py-2">{p.invoice}</td>
                                        <td className="py-2 text-right">{money(p.amount)}</td>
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
                         />
                    ) : (
                         <p className="text-sm text-ink-2">{copy.noPayments}</p>
                    )}
               </div>

               <div>
                    <h3 className="mb-2 text-sm font-semibold text-ink">{copy.movements}</h3>
                    {drawer.movements.length ? (
                         <PagedTable
                              ariaLabel={copy.movements}
                              head={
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
                              }
                              rows={drawer.movements.map((mv, i) => (
                                   <tr key={i} className="border-b border-line last:border-0">
                                        <td className="tabular py-2">{timeOf(mv.at, locale)}</td>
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
                                                  mv.kind === 'out' ? -mv.amount : mv.amount,
                                                  mv.currency,
                                             )}
                                        </td>
                                        <td className="py-2 pl-4 text-ink">{mv.reason}</td>
                                        <td className="py-2 text-ink-2">{mv.by}</td>
                                   </tr>
                              ))}
                         />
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
                    <PagedTable
                         ariaLabelledBy="drawer-history"
                         head={
                              <thead>
                                   <tr className="border-b border-line bg-paper/60 text-left text-xs text-ink-3">
                                        <th className="px-4 py-2 font-medium">{cols.cashier}</th>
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
                         }
                         rows={drawers.map((d) => {
                              const split = d.expectedKhr != null
                              const chips: [CashCurrency, number][] = split
                                   ? [
                                          ['USD', d.difference ?? 0],
                                          ['KHR', d.differenceKhr ?? 0],
                                     ]
                                   : [['USD', d.difference ?? 0]]
                              return (
                                   <tr key={d.id} className="border-b border-line last:border-0">
                                        <td className="px-4 py-2 font-medium text-ink">
                                             {d.openedBy}
                                             <HandoverNote drawer={d} copy={copy} />
                                        </td>
                                        <td className="tabular px-4 py-2 whitespace-nowrap">
                                             {formatDate(d.openedAt, locale)} ·{' '}
                                             {timeOf(d.openedAt, locale)}
                                        </td>
                                        <td className="tabular px-4 py-2">
                                             {d.closedAt ? timeOf(d.closedAt, locale) : ''}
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
                                                       const kind = differenceKind(difference)
                                                       return (
                                                            <span
                                                                 key={currency}
                                                                 className={cn(
                                                                      'tabular inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                                                                      DIFFERENCE_TONE[kind],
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
                    />
               ) : (
                    <p className="px-4 py-6 text-sm text-ink-2">{copy.noHistory}</p>
               )}
          </section>
     )
}

/** "Continued from Dara's drawer" · "Handed to Sophea" (a handover, decided 2026-12-04) */
function HandoverNote({
     drawer,
     copy,
}: {
     drawer: Pick<
          ClosedDrawer,
          'continuedFromBy' | 'handedTo' | 'handoverAdded' | 'handoverAddedKhr'
     >
     copy: DrawerCopy
}) {
     const lines = [
          drawer.continuedFromBy &&
               interpolate(copy.continuedFrom, { name: drawer.continuedFromBy }),
          addedText(drawer) && interpolate(copy.addedAtHandover, { amount: addedText(drawer) }),
          drawer.handedTo && interpolate(copy.handedTo, { name: drawer.handedTo }),
     ].filter(Boolean)
     return lines.map((line) => (
          <span key={line as string} className="block text-xs font-normal text-ink-2">
               {line}
          </span>
     ))
}

/** "+$20.00 + KHR 40,000": the cash added on top at a handover ('' = none) */
function addedText(d: { handoverAdded?: number | null; handoverAddedKhr?: number | null }) {
     return [
          d.handoverAdded ? money(d.handoverAdded) : '',
          d.handoverAddedKhr ? money(d.handoverAddedKhr, 'KHR') : '',
     ]
          .filter(Boolean)
          .join(' + ')
}

/** "Open since 4 Dec" in red: a drawer left open from an earlier day (decided 2026-12-15) */
function StaleChip({
     openedAt,
     locale,
     copy,
}: {
     openedAt: string
     locale: Locale
     copy: DrawerCopy
}) {
     return (
          <span
               data-testid="drawer-stale"
               className="rounded-full bg-error/10 px-2 py-0.5 text-xs font-semibold text-error"
          >
               {interpolate(copy.stale, { date: formatDate(openedAt, locale) })}
          </span>
     )
}
