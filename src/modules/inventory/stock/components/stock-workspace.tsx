'use client'

import { SlidersHorizontal } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { TokScanList, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { listHref } from '@/shared/lib/list-query'
import { cn } from '@/shared/lib/utils'

import { MovementsTable } from '../../components/movements-table'
import { roundQty } from '../../logic/stock'
import type {
     StockItemOption,
     StockLocationOption,
     StockMovementRow,
     StockOnHand,
} from '../../types/stock'
import { StockAdjustFormModal } from '../adjust/form'
import { STOCK_TABS, type StockQuery, type StockTab } from '../query'

const qty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 })

/** An item's row: its stock per location and in all */
type Row = StockItemOption & { at: Record<number, number>; total: number; low: boolean }

/**
 * The Stock tab (Module 17 spec §6) in the shared tok-scan list: tabs All / Low / Below zero with
 * counts, search, one column per location, total, value, Adjust stock per row; the latest ledger
 * lines below.
 */
export function StockWorkspace({
     items,
     locations,
     onHand,
     movements,
     query,
     canAdjust,
     branch,
}: {
     items: StockItemOption[]
     locations: StockLocationOption[]
     onHand: StockOnHand
     movements: StockMovementRow[]
     query: StockQuery
     canAdjust: boolean
     branch: string
}) {
     const { m, locale } = useTranslations('inventoryStock')
     const units = useTranslations('inventoryStockItems').m.units
     const [adjusting, setAdjusting] = useState<{ item?: number; location?: number } | null>(null)
     const ready = items.length > 0 && locations.length > 0
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })

     const all: Row[] = items.map((item) => {
          const at = onHand[item.id] ?? {}
          const total = roundQty(Object.values(at).reduce((a, b) => a + b, 0))
          return { ...item, at, total, low: item.minLevel != null && total <= item.minLevel }
     })
     const inTab: Record<StockTab, (r: Row) => boolean> = {
          all: () => true,
          low: (r) => r.low,
          negative: (r) => r.total < 0,
     }
     const search = query.q.toLowerCase()
     const rows = all.filter(
          (r) =>
               inTab[query.tab](r) &&
               (!search ||
                    [r.name.en, r.name.km, r.name.zh].some((n) =>
                         n?.toLowerCase().includes(search),
                    )),
     )
     const totalValue = all.reduce((sum, r) => sum + Math.max(0, r.total) * r.averageCost, 0)

     const columns: TableColumn<Row>[] = [
          {
               id: 'item',
               header: m.columns.item,
               cell: (r) => (
                    <span className="flex items-center gap-2 font-medium text-ink">
                         {pickText(r.name, locale)}
                         {r.low && (
                              <span className="rounded-full bg-saffron-50 px-2 py-0.5 text-xs font-semibold text-ink-2">
                                   {m.low}
                              </span>
                         )}
                    </span>
               ),
          },
          ...locations.map((l): TableColumn<Row> => ({
               id: `location-${l.id}`,
               header: l.name,
               align: 'right',
               cell: (r) => {
                    const v = r.at[l.id] ?? 0
                    return (
                         <span
                              className={cn(
                                   'whitespace-nowrap',
                                   v < 0 ? 'text-error' : 'text-ink-2',
                              )}
                         >
                              {qty(v)} {units[r.baseUnit]}
                         </span>
                    )
               },
          })),
          {
               id: 'total',
               header: m.columns.total,
               align: 'right',
               cell: (r) => (
                    <span
                         className={cn(
                              'font-semibold whitespace-nowrap',
                              r.total < 0 ? 'text-error' : 'text-ink',
                         )}
                    >
                         {qty(r.total)} {units[r.baseUnit]}
                    </span>
               ),
          },
          {
               id: 'value',
               header: m.columns.value,
               align: 'right',
               className: 'text-ink-2',
               cell: (r) => money(Math.max(0, r.total) * r.averageCost),
          },
          ...(canAdjust
               ? [
                      {
                           id: 'actions',
                           header: m.adjustButton,
                           srOnlyHeader: true,
                           align: 'right' as const,
                           className: 'w-12',
                           cell: (r: Row) => (
                                <button
                                     type="button"
                                     aria-label={[m.adjustButton, pickText(r.name, locale)].join(
                                          ' · ',
                                     )}
                                     onClick={() => setAdjusting({ item: r.id })}
                                     className="flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-ink"
                                >
                                     <SlidersHorizontal aria-hidden className="size-4" />
                                </button>
                           ),
                      },
                 ]
               : []),
     ]

     return (
          <div className="space-y-6">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">
                         {interpolate(m.intro, { branch })}
                    </p>
                    {ready && (
                         <p className="tabular text-sm font-semibold text-ink">
                              {interpolate(m.value, { amount: money(totalValue) })}
                         </p>
                    )}
                    {canAdjust && ready && (
                         <button
                              type="button"
                              onClick={() => setAdjusting({})}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <SlidersHorizontal aria-hidden className="size-4" />
                              {m.adjustButton}
                         </button>
                    )}
               </div>

               {!ready ? (
                    <div className="space-y-2 rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink-2">
                         <p>{m.notReady}</p>
                         <p className="flex flex-wrap justify-center gap-3 font-semibold">
                              {items.length === 0 && (
                                   <Link
                                        href={APP_ROUTES.stockItems}
                                        className="text-brand-700 underline"
                                   >
                                        {m.addItems}
                                   </Link>
                              )}
                              {locations.length === 0 && (
                                   <Link
                                        href={APP_ROUTES.stockLocations}
                                        className="text-brand-700 underline"
                                   >
                                        {m.addLocations}
                                   </Link>
                              )}
                         </p>
                    </div>
               ) : (
                    <TokScanList
                         tabs={{
                              label: m.tabsLabel,
                              active: query.tab,
                              items: STOCK_TABS.map((tab) => ({
                                   id: tab,
                                   label: m.tabs[tab],
                                   count: localizeDigits(all.filter(inTab[tab]).length, locale),
                                   href: listHref(APP_ROUTES.inventoryStock, { tab, q: query.q }),
                              })),
                         }}
                         search={{
                              action: APP_ROUTES.inventoryStock,
                              placeholder: m.searchPlaceholder,
                              defaultValue: query.q,
                              name: 'q',
                              keep: { tab: query.tab === 'all' ? undefined : query.tab },
                         }}
                    >
                         <TokScanTable
                              columns={columns}
                              rows={rows}
                              rowKey={(r) => r.id}
                              empty={query.q || query.tab !== 'all' ? m.noMatch : m.noItems}
                              caption={m.tableCaption}
                         />
                    </TokScanList>
               )}

               <section aria-labelledby="stock-movements" className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                         <h2 id="stock-movements" className="text-base font-bold text-ink">
                              {m.movements.title}
                         </h2>
                         {movements.length > 0 && (
                              <Link
                                   href={APP_ROUTES.inventoryMovements}
                                   className="text-sm font-semibold text-brand-700 underline"
                              >
                                   {m.movements.all}
                              </Link>
                         )}
                    </div>
                    <div className="overflow-hidden rounded-2xl border border-line bg-white">
                         <MovementsTable
                              movements={movements}
                              items={new Map(items.map((i) => [i.id, i]))}
                              locations={new Map(locations.map((l) => [l.id, l.name]))}
                              paged={false}
                         />
                    </div>
               </section>

               {adjusting && (
                    <StockAdjustFormModal
                         key={`${adjusting.item ?? ''}-${adjusting.location ?? ''}`}
                         isOpen
                         onOpenChange={(open) => !open && setAdjusting(null)}
                         items={items}
                         locations={locations}
                         start={adjusting}
                    />
               )}
          </div>
     )
}
