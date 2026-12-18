import {
     Banknote,
     Ban,
     ClipboardList,
     HandCoins,
     Receipt,
     ReceiptText,
     Undo2,
     Wallet,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { CountUp } from '@/shared/components/motion/count-up'
import { TableCard, TokScanTable } from '@/shared/components/tok-scan-table'
import { StatCard, StatNote } from '@/shared/components/ui/stat-card'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, formatTime, interpolate, localizeDigits } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { ShiftReportCard } from '../components/shift-report-card'
import { TakenList } from '../components/taken-list'
import { clockLabel, durationLabel, PresencePill, RoleChip } from '../components/staff-ui'
import { SendSummaryButton } from './components/send-summary-button'
import { ShiftButtons } from './components/shift-buttons'
import { loadMyShift } from './data'

export async function myShiftMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('staff')
     return { title: m.meta.myShift }
}

/**
 * /my-shift — the staff member's own page (Module 12 spec §6): are they on shift, Clock in / out
 * and breaks, their sales this shift (orders they served), and their last end-of-shift reports.
 * Staff who take cash: what the offline POS kept on this device is sent from here too, once the
 * internet is back. Refreshes every minute so the time and sales stay current.
 */
export async function MyShiftPage() {
     const view = await loadMyShift()
     const { m, locale } = await getTranslations('staff')
     const methods = (await getTranslations('billing', locale)).m.methods
     const copy = m.myShift
     const { member, current, assigned, plan } = view
     const state = !current ? 'off' : current.onBreakSince !== null ? 'break' : 'on'
     const manual = !member.autoClock || !assigned || current?.record.mode === 'manual'
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     // Staff who take cash: what the POS did offline (sales, My shift taps) is sent from here too.
     // billing imports staff: loaded here, so the two never import each other
     const OfflineSync = view.takesCash ? (await import('@/modules/billing')).OfflineSync : null

     let statusLine: string
     if (state === 'off') statusLine = copy.off
     else if (state === 'break')
          statusLine = interpolate(copy.onBreak, {
               time: clockLabel(current!.onBreakSince!, locale),
          })
     else statusLine = interpolate(copy.on, { time: clockLabel(current!.record.clockIn, locale) })

     let autoLine: string | null = null
     if (member.autoClock && plan) {
          autoLine =
               state === 'off'
                    ? null
                    : interpolate(copy.autoRunning, {
                           from: clockLabel(plan.from, locale),
                           to: clockLabel(plan.to, locale),
                      })
     } else if (member.autoClock && assigned && state === 'off') {
          autoLine = interpolate(copy.autoNext, { time: formatTime(assigned.from, locale) })
     }

     return (
          <TranslationsProvider namespaces={['staff', 'billing']}>
               <LiveRefresh seconds={60} />
               <div className="space-y-6">
                    {OfflineSync && <OfflineSync />}
                    <section
                         aria-labelledby="my-shift-title"
                         className="rounded-2xl border border-line bg-white p-5"
                    >
                         <div className="flex flex-wrap items-start justify-between gap-4">
                              <div className="flex min-w-0 items-center gap-3">
                                   <span
                                        aria-hidden
                                        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-lg font-bold text-brand-700"
                                   >
                                        {member.name.trim().charAt(0).toUpperCase()}
                                   </span>
                                   <div className="min-w-0">
                                        <h1
                                             id="my-shift-title"
                                             className="text-xl font-bold text-ink"
                                        >
                                             {interpolate(copy.hello, { name: member.name })}
                                        </h1>
                                        <p className="flex flex-wrap items-center gap-2 text-sm text-ink-3">
                                             <RoleChip role={member.role} m={m} />
                                             <span>
                                                  {view.outlet.name} ·{' '}
                                                  {assigned
                                                       ? `${assigned.name} ${formatTime(assigned.from, locale)}–${formatTime(assigned.to, locale)}`
                                                       : copy.noShift}
                                             </span>
                                             <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-ink-2">
                                                  {member.autoClock && assigned
                                                       ? copy.autoChip
                                                       : copy.manualChip}
                                             </span>
                                        </p>
                                   </div>
                              </div>
                              <PresencePill
                                   presence={
                                        state === 'off'
                                             ? 'offShift'
                                             : state === 'break'
                                               ? 'onBreak'
                                               : 'onShift'
                                   }
                                   m={m}
                              />
                         </div>

                         {/* On shift, taking cash, no drawer yet (decided 2026-12-15): open it first */}
                         {current && view.takesCash && !view.drawerOpen && (
                              <div
                                   data-testid="open-drawer-first"
                                   className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4"
                              >
                                   <Wallet aria-hidden className="size-6 shrink-0 text-brand-700" />
                                   <div className="min-w-0 flex-1">
                                        <p className="font-semibold text-ink">
                                             {copy.openDrawerTitle}
                                        </p>
                                        <p className="text-sm text-ink-2">{copy.openDrawerBody}</p>
                                   </div>
                                   <Link
                                        href={APP_ROUTES.cashDrawer}
                                        className="inline-flex h-11 items-center rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800"
                                   >
                                        {copy.openDrawerGo}
                                   </Link>
                              </div>
                         )}

                         {current && view.drawerOpen && (
                              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-saffron-50 px-3 py-2 text-sm text-ink">
                                   <span className="min-w-0 flex-1">{copy.drawerOpen}</span>
                                   <Link
                                        href={APP_ROUTES.cashDrawer}
                                        className="font-semibold text-brand-700 underline"
                                   >
                                        {copy.drawerOpenLink}
                                   </Link>
                              </p>
                         )}

                         <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
                              <div className="space-y-1">
                                   <p className="text-lg font-semibold text-ink">{statusLine}</p>
                                   {autoLine && <p className="text-sm text-ink-3">{autoLine}</p>}
                                   {current && (
                                        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
                                             <span>
                                                  {copy.worked}:{' '}
                                                  <strong className="tabular text-ink">
                                                       {durationLabel(
                                                            current.workedMinutes,
                                                            m,
                                                            locale,
                                                       )}
                                                  </strong>
                                             </span>
                                             <span>
                                                  {copy.breakTime}:{' '}
                                                  <strong className="tabular text-ink">
                                                       {durationLabel(
                                                            current.breakMinutes,
                                                            m,
                                                            locale,
                                                       )}
                                                  </strong>
                                             </span>
                                             {current.lateMinutes > 0 && (
                                                  <span className="font-medium text-saffron-600">
                                                       {interpolate(copy.late, {
                                                            minutes: localizeDigits(
                                                                 current.lateMinutes,
                                                                 locale,
                                                            ),
                                                       })}
                                                  </span>
                                             )}
                                        </p>
                                   )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                   <ShiftButtons
                                        state={state}
                                        manual={manual}
                                        drawerOpen={view.drawerOpen}
                                        drawerStart={view.drawerStart}
                                        unpaidBills={view.unpaidBills}
                                   />
                                   {view.canSendSummary && <SendSummaryButton />}
                                   <Link
                                        href={APP_ROUTES.orders}
                                        className="inline-flex h-12 items-center rounded-xl px-4 text-base font-semibold text-brand-700 hover:bg-brand-50"
                                   >
                                        {copy.goOrders}
                                   </Link>
                              </div>
                         </div>
                    </section>

                    {current && (
                         <section aria-labelledby="my-money" className="space-y-3">
                              <h2 id="my-money" className="font-semibold text-ink">
                                   {copy.money.title}
                              </h2>
                              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                                   <StatCard
                                        label={copy.money.bills}
                                        icon={ReceiptText}
                                        value={
                                             <CountUp value={current.money.bills} locale={locale} />
                                        }
                                        footer={
                                             <StatNote>
                                                  {interpolate(copy.money.payments, {
                                                       count: localizeDigits(
                                                            current.money.payments,
                                                            locale,
                                                       ),
                                                  })}
                                             </StatNote>
                                        }
                                   />
                                   <StatCard
                                        label={copy.money.collected}
                                        icon={Wallet}
                                        value={
                                             <CountUp
                                                  value={current.money.collected}
                                                  format="cents"
                                                  locale={locale}
                                             />
                                        }
                                   />
                                   <StatCard
                                        label={copy.money.refunds}
                                        icon={Undo2}
                                        value={
                                             <CountUp
                                                  value={current.money.refunded}
                                                  format="cents"
                                                  locale={locale}
                                             />
                                        }
                                        footer={
                                             <StatNote>
                                                  {localizeDigits(current.money.refunds, locale)}
                                             </StatNote>
                                        }
                                   />
                                   <StatCard
                                        label={copy.money.net}
                                        icon={HandCoins}
                                        className="bg-brand-50"
                                        value={
                                             <CountUp
                                                  value={current.money.net}
                                                  format="cents"
                                                  locale={locale}
                                             />
                                        }
                                   />
                              </div>
                              {current.money.payments === 0 && current.money.refunds === 0 ? (
                                   <p className="rounded-2xl border border-dashed border-line bg-white p-4 text-center text-sm text-ink-3">
                                        {copy.money.empty}
                                   </p>
                              ) : (
                                   <dl
                                        aria-label={copy.money.byMethod}
                                        className="flex flex-wrap items-baseline gap-x-6 gap-y-2 rounded-2xl border border-line bg-brand-50 px-4 py-3 text-sm"
                                   >
                                        {current.money.byMethod.map((x) => (
                                             <div
                                                  key={x.method}
                                                  className="flex items-baseline gap-1.5"
                                             >
                                                  <dt className="text-xs text-ink-3">
                                                       {methods[x.method]}
                                                  </dt>
                                                  <dd className="tabular font-semibold text-ink">
                                                       {money(x.total)}
                                                  </dd>
                                             </div>
                                        ))}
                                   </dl>
                              )}
                              <p className="text-xs text-ink-3">{copy.money.note}</p>
                              <TableCard>
                                   <h3 className="px-4 pt-3 pb-2 text-sm font-semibold text-ink">
                                        {m.taken.title}
                                   </h3>
                                   <TakenList rows={current.transactions} methods={methods} />
                              </TableCard>
                         </section>
                    )}

                    {current && (
                         <section aria-labelledby="my-sales" className="space-y-3">
                              <h2 id="my-sales" className="font-semibold text-ink">
                                   {copy.sales.title}
                              </h2>
                              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                                   <StatCard
                                        label={copy.sales.served}
                                        icon={ClipboardList}
                                        value={
                                             <CountUp
                                                  value={current.sales.served}
                                                  locale={locale}
                                             />
                                        }
                                        footer={
                                             <StatNote>
                                                  {interpolate(copy.sales.steps, {
                                                       count: localizeDigits(
                                                            current.sales.steps,
                                                            locale,
                                                       ),
                                                  })}
                                             </StatNote>
                                        }
                                   />
                                   <StatCard
                                        label={copy.sales.net}
                                        icon={Receipt}
                                        value={
                                             <CountUp
                                                  value={current.sales.net}
                                                  format="cents"
                                                  locale={locale}
                                             />
                                        }
                                   />
                                   <StatCard
                                        label={copy.sales.total}
                                        icon={Banknote}
                                        value={
                                             <CountUp
                                                  value={current.sales.total}
                                                  format="cents"
                                                  locale={locale}
                                             />
                                        }
                                   />
                                   <StatCard
                                        label={copy.sales.cancelled}
                                        icon={Ban}
                                        value={
                                             <CountUp
                                                  value={current.sales.cancelled}
                                                  locale={locale}
                                             />
                                        }
                                        footer={
                                             <StatNote>
                                                  {money(current.sales.cancelledValue)}
                                             </StatNote>
                                        }
                                   />
                              </div>
                              <TableCard>
                                   <TokScanTable
                                        caption={copy.sales.title}
                                        minWidth="28rem"
                                        rows={current.sales.rows}
                                        rowKey={(r) => r.order.id}
                                        empty={copy.sales.empty}
                                        columns={[
                                             {
                                                  id: 'order',
                                                  header: copy.sales.columns.order,
                                                  cell: (r) => (
                                                       <span className="font-semibold text-ink">
                                                            #{r.order.number}
                                                       </span>
                                                  ),
                                             },
                                             {
                                                  id: 'table',
                                                  header: copy.sales.columns.table,
                                                  cell: (r) => r.order.table || '–',
                                             },
                                             {
                                                  id: 'time',
                                                  header: copy.sales.columns.time,
                                                  cell: (r) => clockLabel(r.at, locale),
                                             },
                                             {
                                                  id: 'total',
                                                  header: copy.sales.columns.total,
                                                  align: 'right',
                                                  cell: (r) => (
                                                       <span className="tabular font-semibold">
                                                            {money(r.order.total)}
                                                       </span>
                                                  ),
                                             },
                                        ]}
                                   />
                              </TableCard>
                         </section>
                    )}

                    <section aria-labelledby="my-history" className="space-y-3">
                         <h2 id="my-history" className="font-semibold text-ink">
                              {copy.history}
                         </h2>
                         {view.history.length === 0 ? (
                              <p className="rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-ink-3">
                                   {copy.historyEmpty}
                              </p>
                         ) : (
                              <div className={cn('grid gap-3 md:grid-cols-2 xl:grid-cols-3')}>
                                   {view.history.map((shift) => (
                                        <ShiftReportCard
                                             key={shift.id}
                                             staffName={member.name}
                                             shift={shift}
                                             methods={methods}
                                             transactions={shift.transactions}
                                        />
                                   ))}
                              </div>
                         )}
                    </section>
               </div>
          </TranslationsProvider>
     )
}
