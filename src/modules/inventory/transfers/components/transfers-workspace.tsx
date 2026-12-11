'use client'

import { ArrowLeftRight, PackageCheck, Undo2 } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanList, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDateTime, interpolate, localizeDigits } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { listHref } from '@/shared/lib/list-query'
import { cn } from '@/shared/lib/utils'

import type { StockItemOption } from '../../types/stock'
import type { TransferRow, TransfersData } from '../../types/transfer'
import { TRANSFER_TABS, type TransferQuery, type TransferTab } from '../query'
import { cancelStockTransfer } from '../transfer/actions'
import { locationLabel, ReceiveTransferModal, TransferFormModal } from '../transfer/form'

const qty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 })

const IN_TAB: Record<TransferTab, (t: TransferRow) => boolean> = {
     all: () => true,
     incoming: (t) => t.direction === 'in' && t.status === 'sent',
     outgoing: (t) => t.direction === 'out' && t.status === 'sent',
     done: (t) => t.status !== 'sent',
}

/**
 * The Transfers tab (Module 17 spec §3.6, §6) in the shared tok-scan list: New transfer (drawer),
 * tabs All / Incoming / On the way / Done with counts, search by number or note; per row where
 * from and to, what moved (and what arrived), status, Receive (incoming) or Cancel (on the way).
 */
export function TransfersWorkspace({
     transfers,
     locations,
     onHand,
     items,
     query,
     canEdit,
}: TransfersData & { items: StockItemOption[]; query: TransferQuery; canEdit: boolean }) {
     const { m, locale } = useTranslations('inventoryTransfers')
     const common = useTranslations('common').m
     const units = useTranslations('inventoryStockItems').m.units
     const [sending, setSending] = useState(false)
     const [receiving, setReceiving] = useState<TransferRow | null>(null)
     const [pending, startTransition] = useTransition()
     const itemById = new Map(items.map((i) => [i.id, i]))
     const locationById = new Map(locations.map((l) => [l.id, l]))
     const active = locations.filter((l) => !l.archived)
     const ready = items.length > 0 && active.some((l) => l.here) && active.length > 1
     const search = query.q.toLowerCase()
     const rows = transfers.filter(
          (t) =>
               IN_TAB[query.tab](t) &&
               (!search || [t.number, t.note].some((v) => v?.toLowerCase().includes(search))),
     )

     const status = (t: TransferRow) => {
          const waiting = t.status === 'sent' && t.direction === 'in'
          const label = waiting ? m.status.waiting : m.status[t.status]
          return (
               <span
                    className={cn(
                         'rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                         t.status === 'received' && 'bg-brand-50 text-brand-800',
                         t.status === 'sent' && 'bg-saffron-50 text-ink-2',
                         t.status === 'cancelled' && 'bg-paper text-ink-3',
                    )}
               >
                    {label}
               </span>
          )
     }

     const columns: TableColumn<TransferRow>[] = [
          {
               id: 'number',
               header: m.columns.number,
               cell: (t) => (
                    <span>
                         <span className="font-semibold whitespace-nowrap text-ink">
                              {t.number}
                         </span>
                         {t.note && <span className="block text-xs text-ink-3">{t.note}</span>}
                    </span>
               ),
          },
          {
               id: 'at',
               header: m.columns.at,
               className: 'whitespace-nowrap text-ink-3',
               cell: (t) => formatDateTime(t.sentAt, locale),
          },
          {
               id: 'route',
               header: m.columns.route,
               className: 'text-ink-2',
               cell: (t) =>
                    `${locationLabel(locationById.get(t.from))} → ${locationLabel(locationById.get(t.to))}`,
          },
          {
               id: 'lines',
               header: m.columns.lines,
               className: 'text-ink-2',
               cell: (t) => (
                    <ul className="space-y-0.5">
                         {t.lines.map((l) => {
                              const item = itemById.get(l.item)
                              const unit = item ? units[item.baseUnit] : ''
                              const short = l.received !== null && l.received < l.sent
                              return (
                                   <li key={l.item}>
                                        {item ? pickText(item.name, locale) : '—'} {qty(l.sent)}{' '}
                                        {unit}
                                        {short && (
                                             <span className="text-error">
                                                  {' '}
                                                  (
                                                  {interpolate(m.arrived, {
                                                       quantity: `${qty(l.received!)} ${unit}`,
                                                  })}
                                                  )
                                             </span>
                                        )}
                                   </li>
                              )
                         })}
                    </ul>
               ),
          },
          { id: 'status', header: m.columns.status, cell: status },
          {
               id: 'by',
               header: m.columns.by,
               className: 'text-ink-3',
               cell: (t) => (
                    <span>
                         {t.by}
                         {t.receivedBy && t.direction !== 'here' && (
                              <span className="block text-xs">→ {t.receivedBy}</span>
                         )}
                    </span>
               ),
          },
          ...(canEdit
               ? [
                      {
                           id: 'actions',
                           header: m.columns.actions,
                           srOnlyHeader: true,
                           align: 'right' as const,
                           cell: (t: TransferRow) =>
                                t.status !== 'sent' ? null : t.direction === 'in' ? (
                                     <button
                                          type="button"
                                          onClick={() => setReceiving(t)}
                                          aria-label={[m.receiveButton, t.number].join(' · ')}
                                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800"
                                     >
                                          <PackageCheck aria-hidden className="size-4" />
                                          {m.receiveButton}
                                     </button>
                                ) : (
                                     <TokScanConfirmModal
                                          title={interpolate(m.cancelTitle, { number: t.number })}
                                          description={interpolate(m.cancelBody, {
                                               location: locationLabel(locationById.get(t.from)),
                                          })}
                                          trigger={
                                               <Button
                                                    aria-label={[m.cancelButton, t.number].join(
                                                         ' · ',
                                                    )}
                                                    className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-ink data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                                               >
                                                    <Undo2 aria-hidden className="size-4" />
                                               </Button>
                                          }
                                          actions={(close) => (
                                               <>
                                                    <button
                                                         type="button"
                                                         onClick={close}
                                                         className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                                                    >
                                                         {common.actions.cancel}
                                                    </button>
                                                    <button
                                                         type="button"
                                                         disabled={pending}
                                                         onClick={() =>
                                                              startTransition(async () => {
                                                                   const result =
                                                                        await cancelStockTransfer(
                                                                             t.id,
                                                                        )
                                                                   if (result.ok)
                                                                        toast.success(m.cancelled)
                                                                   else
                                                                        toast.error(
                                                                             m.errors.notFound,
                                                                        )
                                                                   close()
                                                              })
                                                         }
                                                         className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                                                    >
                                                         {m.cancelButton}
                                                    </button>
                                               </>
                                          )}
                                     />
                                ),
                      },
                 ]
               : []),
     ]

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">{m.intro}</p>
                    {canEdit && ready && (
                         <button
                              type="button"
                              onClick={() => setSending(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <ArrowLeftRight aria-hidden className="size-4" />
                              {m.newButton}
                         </button>
                    )}
               </div>

               {!ready && (
                    <p className="rounded-2xl bg-saffron-50 px-4 py-3 text-sm text-ink">
                         {m.notReady}{' '}
                         <Link
                              href={APP_ROUTES.stockItems}
                              className="font-semibold text-brand-700 underline"
                         >
                              {m.addItems}
                         </Link>
                         {' · '}
                         <Link
                              href={APP_ROUTES.stockLocations}
                              className="font-semibold text-brand-700 underline"
                         >
                              {m.addLocations}
                         </Link>
                    </p>
               )}

               <TokScanList
                    tabs={{
                         label: m.tabsLabel,
                         active: query.tab,
                         items: TRANSFER_TABS.map((tab) => ({
                              id: tab,
                              label: m.tabs[tab],
                              count: localizeDigits(transfers.filter(IN_TAB[tab]).length, locale),
                              href: listHref(APP_ROUTES.inventoryTransfers, { tab, q: query.q }),
                         })),
                    }}
                    search={{
                         action: APP_ROUTES.inventoryTransfers,
                         placeholder: m.searchPlaceholder,
                         defaultValue: query.q,
                         name: 'q',
                         keep: { tab: query.tab === 'all' ? undefined : query.tab },
                    }}
               >
                    <TokScanTable
                         columns={columns}
                         rows={rows}
                         rowKey={(t) => t.id}
                         empty={query.q || query.tab !== 'all' ? m.noMatch : m.empty}
                         caption={m.meta.title}
                    />
               </TokScanList>

               {sending && (
                    <TransferFormModal
                         items={items}
                         locations={locations}
                         onHand={onHand}
                         onClose={() => setSending(false)}
                    />
               )}
               {receiving && (
                    <ReceiveTransferModal
                         key={receiving.id}
                         transfer={receiving}
                         items={items}
                         locations={locations}
                         onClose={() => setReceiving(null)}
                    />
               )}
          </div>
     )
}
