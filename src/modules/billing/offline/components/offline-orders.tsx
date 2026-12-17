'use client'

import { Printer, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { Note } from '@/shared/components/ui/note'
import { formatMoney, formatTime, interpolate, plural } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import {
     type OfflineKitchen,
     type OfflineSale,
     type OfflineTab,
     offlineTabTime,
     saleBillTotals,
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
 * (its rounds, paid or not) — with Print again for the receipt and each kitchen ticket. A manager
 * or the owner can take a dish sent offline off a table not paid yet (Remove, with why).
 */
export function OfflineOrders({
     queue,
     kitchen,
     onPrint,
     canRemove,
     onRemove,
}: {
     queue: OfflineQueue
     /** The branch uses the Kitchen Display: kitchen tickets can be printed again */
     kitchen: boolean
     onPrint: (job: PrintJob) => void
     /** May take dishes off by themselves (a manager or the owner: no PIN offline) */
     canRemove: boolean
     onRemove: (tab: OfflineTab, round: number, line: number, reason: string) => Promise<boolean>
}) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     const [removing, setRemoving] = useState<{
          tab: OfflineTab
          round: number
          line: number
     } | null>(null)
     const [reason, setReason] = useState('')
     const [tried, setTried] = useState(false)
     const closeRemove = () => {
          setRemoving(null)
          setReason('')
          setTried(false)
     }
     const confirmRemove = async () => {
          setTried(true)
          if (!removing || !reason.trim()) return
          if (await onRemove(removing.tab, removing.round, removing.line, reason.trim()))
               closeRemove()
     }
     const removingLine = removing?.tab.rounds[removing.round]?.lines[removing.line]
     const time = (iso: string) => formatTime(clockAtRestaurant(new Date(iso)).time, locale)
     const rows: ({ at: string; sale: OfflineSale } | { at: string; tab: OfflineTab })[] = [
          ...queue.sales.map((sale) => ({ at: sale.at, sale })),
          ...queue.tabs.map((tab) => ({ at: offlineTabTime(tab), tab })),
     ].sort((a, b) => b.at.localeCompare(a.at))

     if (!rows.length) return <Note className="max-w-xl">{copy.orders.empty}</Note>

     return (
          <>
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
                                             {usd(saleBillTotals(sale).total)}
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
                                                  plural(
                                                       locale,
                                                       tab.rounds.length,
                                                       copy.orders.rounds,
                                                  ),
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
                                                            onPrint(
                                                                 roundJob(tab, round, i, m, locale),
                                                            )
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
                                   {canRemove && !tab.paid && (
                                        <ul className="w-full space-y-1 border-t border-line pt-2 text-sm">
                                             {tab.rounds.flatMap((round, r) =>
                                                  round.lines.map((line, l) => (
                                                       <li
                                                            key={`${round.id}-${l}`}
                                                            className="flex items-center gap-2"
                                                       >
                                                            <span className="min-w-0 flex-1 text-ink">
                                                                 <span className="tabular text-ink-2">
                                                                      #{r + 1}
                                                                 </span>{' '}
                                                                 {line.quantity}×{' '}
                                                                 {pickText(line.name, locale)}
                                                            </span>
                                                            <button
                                                                 type="button"
                                                                 onClick={() =>
                                                                      setRemoving({
                                                                           tab,
                                                                           round: r,
                                                                           line: l,
                                                                      })
                                                                 }
                                                                 className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-error hover:bg-error/10"
                                                            >
                                                                 <Trash2
                                                                      aria-hidden
                                                                      className="size-4"
                                                                 />
                                                                 {copy.orders.remove}
                                                            </button>
                                                       </li>
                                                  )),
                                             )}
                                        </ul>
                                   )}
                              </li>
                         )
                    })}
               </ul>
               {removing && removingLine && (
                    <TokScanModal
                         title={copy.orders.removeTitle}
                         placement="center"
                         size="sm"
                         isOpen
                         onOpenChange={(open) => {
                              if (!open) closeRemove()
                         }}
                    >
                         <ModalBody className="space-y-4 pb-5">
                              <p className="text-ink">
                                   {interpolate(copy.orders.removeBody, {
                                        dish: `${removingLine.quantity}× ${pickText(removingLine.name, locale)}`,
                                        table: tableName(removing.tab.table.label, m),
                                   })}
                              </p>
                              <Field
                                   id="offline-remove-reason"
                                   label={copy.orders.reason}
                                   required
                                   error={tried && !reason.trim() ? m.errors.required : undefined}
                              >
                                   <input
                                        id="offline-remove-reason"
                                        autoComplete="off"
                                        required
                                        maxLength={120}
                                        value={reason}
                                        onChange={(e) => setReason(e.target.value)}
                                        className={inputClass}
                                   />
                              </Field>
                              <div className="grid gap-2 sm:grid-cols-2">
                                   <button
                                        type="button"
                                        onClick={closeRemove}
                                        className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                                   >
                                        {copy.discount.cancel}
                                   </button>
                                   <button
                                        type="button"
                                        onClick={() => void confirmRemove()}
                                        className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:opacity-90"
                                   >
                                        {copy.orders.remove}
                                   </button>
                              </div>
                         </ModalBody>
                    </TokScanModal>
               )}
          </>
     )
}
