'use client'

import { PackagePlus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { TokScanList, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDateTime, formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'

import type { ReceiptRow, ReceiveItemOption } from '../../types/receipt'
import type { StockLocationOption } from '../../types/stock'
import { ReceiveFormModal } from '../receive/form'

const qty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 })

/**
 * The Receive tab (Module 17 spec §3.5, §6) in the shared tok-scan list: Receive goods (drawer) and
 * this branch's deliveries — search by number, supplier or invoice; number, when, where, supplier,
 * what came, total, who; pages.
 */
export function ReceiptsWorkspace({
     receipts,
     items,
     locations,
     q,
     canReceive,
}: {
     receipts: ReceiptRow[]
     items: ReceiveItemOption[]
     locations: StockLocationOption[]
     q: string
     canReceive: boolean
}) {
     const { m, locale } = useTranslations('inventoryReceipts')
     const units = useTranslations('inventoryStockItems').m.units
     const [receiving, setReceiving] = useState(false)
     const itemById = new Map(items.map((i) => [i.id, i]))
     const locationName = new Map(locations.map((l) => [l.id, l.name]))
     const ready = locations.length > 0 && items.some((i) => !i.archived)
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const search = q.toLowerCase()
     const shown = search
          ? receipts.filter((r) =>
                 [r.number, r.supplier, r.invoiceRef].some((v) =>
                      v?.toLowerCase().includes(search),
                 ),
            )
          : receipts

     const columns: TableColumn<ReceiptRow>[] = [
          {
               id: 'number',
               header: m.columns.number,
               cell: (r) => (
                    <span className="font-semibold whitespace-nowrap text-ink">{r.number}</span>
               ),
          },
          {
               id: 'at',
               header: m.columns.at,
               className: 'whitespace-nowrap text-ink-3',
               cell: (r) => formatDateTime(r.receivedAt, locale),
          },
          {
               id: 'location',
               header: m.columns.location,
               className: 'text-ink-2',
               cell: (r) => locationName.get(r.location) ?? '—',
          },
          {
               id: 'supplier',
               header: m.columns.supplier,
               className: 'text-ink-2',
               cell: (r) => (
                    <span>
                         {r.supplier ?? '—'}
                         {r.invoiceRef && (
                              <span className="block text-xs text-ink-3">{r.invoiceRef}</span>
                         )}
                    </span>
               ),
          },
          {
               id: 'lines',
               header: m.columns.lines,
               className: 'text-ink-2',
               cell: (r) =>
                    r.lines
                         .map((l) => {
                              const item = itemById.get(l.item)
                              const unit = l.buyUnit || (item ? units[item.baseUnit] : '')
                              return `${item ? pickText(item.name, locale) : '—'} ${qty(l.quantity)} ${unit}`
                         })
                         .join(' · '),
          },
          {
               id: 'total',
               header: m.columns.total,
               align: 'right',
               cell: (r) => <span className="font-semibold text-ink">{money(r.total)}</span>,
          },
          {
               id: 'by',
               header: m.columns.by,
               className: 'text-ink-3',
               cell: (r) => r.by,
          },
     ]

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">{m.intro}</p>
                    {canReceive && ready && (
                         <button
                              type="button"
                              onClick={() => setReceiving(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <PackagePlus aria-hidden className="size-4" />
                              {m.receiveButton}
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
                    search={{
                         action: APP_ROUTES.inventoryReceipts,
                         placeholder: m.searchPlaceholder,
                         defaultValue: q,
                         name: 'q',
                    }}
               >
                    <TokScanTable
                         columns={columns}
                         rows={shown}
                         rowKey={(r) => r.id}
                         empty={q ? m.noMatch : m.empty}
                         caption={m.meta.title}
                         totals={{
                              number: interpolate(m.totalReceipts, {
                                   count: localizeDigits(shown.length, locale),
                              }),
                              total: (
                                   <span className="font-semibold text-ink">
                                        {money(shown.reduce((sum, r) => sum + r.total, 0))}
                                   </span>
                              ),
                         }}
                    />
               </TokScanList>

               {receiving && (
                    <ReceiveFormModal
                         items={items}
                         locations={locations}
                         onClose={() => setReceiving(false)}
                    />
               )}
          </div>
     )
}
