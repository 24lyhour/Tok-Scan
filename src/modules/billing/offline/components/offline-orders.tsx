'use client'

import { Printer } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { Note } from '@/shared/components/ui/note'
import { formatMoney, formatTime, interpolate, plural } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import {
     type OfflineKitchen,
     type OfflineSale,
     type OfflineTab,
     offlineTabTime,
     tabBill,
} from '../../logic/offline-sale'
import type { OfflineQueue } from '../store'
import type { PrintJob } from './offline-print'
import { roundJob, saleForWho, saleJob, tabReceiptJob, tableName } from './print-jobs'

const usd = (v: number) => formatMoney(v, 'USD', { cents: true })

const BUTTON =
     'inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper'

/** The kitchen's step, as a small chip (none: handed over at once) */
function KitchenChip({ kitchen }: { kitchen: OfflineKitchen | undefined }) {
     const { m } = useTranslations('billing')
     if (!kitchen) return null
     return (
          <span
               className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-semibold',
                    kitchen.status === 'served'
                         ? 'bg-paper text-ink-2'
                         : kitchen.status === 'ready'
                           ? 'bg-success/15 text-success'
                           : 'bg-saffron-50 text-ink',
               )}
          >
               {m.offline.kitchenStatus[kitchen.status]}
          </span>
     )
}

/**
 * Orders tab of the offline register: everything done with no internet on this device and not
 * sent yet, newest first — each sale (its receipt number, total, kitchen step) and each table
 * (its rounds, paid or not) — with Print again for the receipt and each kitchen ticket.
 */
export function OfflineOrders({
     queue,
     kitchen,
     onPrint,
}: {
     queue: OfflineQueue
     /** The branch uses the Kitchen Display: kitchen tickets can be printed again */
     kitchen: boolean
     onPrint: (job: PrintJob) => void
}) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     const time = (iso: string) => formatTime(clockAtRestaurant(new Date(iso)).time, locale)
     const rows: ({ at: string; sale: OfflineSale } | { at: string; tab: OfflineTab })[] = [
          ...queue.sales.map((sale) => ({ at: sale.at, sale })),
          ...queue.tabs.map((tab) => ({ at: offlineTabTime(tab), tab })),
     ].sort((a, b) => b.at.localeCompare(a.at))

     if (!rows.length) return <Note className="max-w-xl">{copy.orders.empty}</Note>

     return (
          <ul data-testid="offline-orders" className="max-w-3xl space-y-2">
               {rows.map((row) => {
                    if ('sale' in row) {
                         const { sale } = row
                         return (
                              <li
                                   key={sale.id}
                                   className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3"
                              >
                                   <div className="min-w-0 flex-1">
                                        <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                                             <span className="tabular">{sale.receipt}</span>
                                             <KitchenChip kitchen={sale.kitchen} />
                                        </p>
                                        <p className="text-sm text-ink-2">
                                             {[time(sale.at), saleForWho(sale, m)].join(' · ')}
                                        </p>
                                   </div>
                                   <span className="tabular font-semibold text-ink">
                                        {usd(sale.totals.total)}
                                   </span>
                                   <div className="flex flex-wrap gap-2">
                                        <button
                                             type="button"
                                             onClick={() =>
                                                  onPrint(
                                                       saleJob(sale, m, locale, {
                                                            kitchen: false,
                                                            receipt: true,
                                                       }),
                                                  )
                                             }
                                             className={BUTTON}
                                        >
                                             <Printer aria-hidden className="size-4" />
                                             {copy.orders.receipt}
                                        </button>
                                        {kitchen && (
                                             <button
                                                  type="button"
                                                  onClick={() =>
                                                       onPrint(
                                                            saleJob(sale, m, locale, {
                                                                 kitchen: true,
                                                                 receipt: false,
                                                            }),
                                                       )
                                                  }
                                                  className={BUTTON}
                                             >
                                                  <Printer aria-hidden className="size-4" />
                                                  {copy.kitchenTicket}
                                             </button>
                                        )}
                                   </div>
                              </li>
                         )
                    }
                    const { tab } = row
                    const receipt = tabReceiptJob(tab, m, locale)
                    return (
                         <li
                              key={tab.id}
                              className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3"
                         >
                              <div className="min-w-0 flex-1">
                                   <p className="font-semibold text-ink">
                                        {[tableName(tab.table.label, m), tab.paid?.receipt]
                                             .filter(Boolean)
                                             .join(' · ')}
                                   </p>
                                   <p className="text-sm text-ink-2">
                                        {[
                                             time(row.at),
                                             plural(locale, tab.rounds.length, copy.orders.rounds),
                                             tab.paid ? null : copy.orders.notPaid,
                                        ]
                                             .filter(Boolean)
                                             .join(' · ')}
                                   </p>
                              </div>
                              <span className="tabular font-semibold text-ink">
                                   {usd(tab.paid?.total ?? tabBill(tab, locale).totals.total)}
                              </span>
                              <div className="flex flex-wrap gap-2">
                                   {receipt && (
                                        <button
                                             type="button"
                                             onClick={() => onPrint(receipt)}
                                             className={BUTTON}
                                        >
                                             <Printer aria-hidden className="size-4" />
                                             {copy.orders.receipt}
                                        </button>
                                   )}
                                   {kitchen &&
                                        tab.rounds.map((round, i) => (
                                             <button
                                                  key={round.id}
                                                  type="button"
                                                  onClick={() =>
                                                       onPrint(roundJob(tab, round, i, m, locale))
                                                  }
                                                  className={BUTTON}
                                             >
                                                  <Printer aria-hidden className="size-4" />
                                                  {interpolate(copy.orders.ticket, {
                                                       ref: `#${i + 1}`,
                                                  })}
                                             </button>
                                        ))}
                              </div>
                         </li>
                    )
               })}
          </ul>
     )
}
