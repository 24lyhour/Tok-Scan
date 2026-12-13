'use client'

import { SlidersHorizontal } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { OutletScope } from '@/shared/components/outlet-scope'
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

/** An item's row: its stock per column (location, or outlet in All outlets) and in all */
type Row = StockItemOption & {
     at: Record<number, number>
     total: number
     low: boolean
     /** All outlets: the outlets it is kept at (Available in) */
     outlets?: number[]
}

/** The All outlets view: one column per outlet, each item's stock there (locations added up) */
type Everywhere = {
     outlets: StockLocationOption[]
     items: (StockItemOption & { outlets: number[] })[]
     onHand: StockOnHand
}

/**
 * The Stock tab (Module 17 spec §6) in the shared tok-scan list: tabs All / Low / Below zero with
 * counts, search, one column per location, total, value, Adjust stock per row; the latest ledger
 * lines below. With 2+ outlets, "All outlets" swaps the location columns for one per outlet (read
 * only: adjusting is done in the outlet itself). A totals row adds up the value of the rows shown.
 */
export function StockWorkspace({
     items,
     locations,
     onHand,
     movements,
     everywhere,
     outletCount,
     query,
     canAdjust: canAdjustHere,
     branch,
}: {
     items: StockItemOption[]
     locations: StockLocationOption[]
     onHand: StockOnHand
     movements: StockMovementRow[]
     /** Set in the All outlets view (`?outlets=all`) */
     everywhere: Everywhere | null
     outletCount: number
     query: StockQuery
     canAdjust: boolean
     branch: string
}) {
     const { m, locale } = useTranslations('inventoryStock')
     const units = useTranslations('inventoryStockItems').m.units
     const [adjusting, setAdjusting] = useState<{ item?: number; location?: number } | null>(null)
     const canAdjust = canAdjustHere && !everywhere
     const ready = everywhere
          ? everywhere.items.length > 0
          : items.length > 0 && locations.length > 0
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const scope = everywhere ? { outlets: 'all' } : {}
     const columnsFor: StockLocationOption[] = everywhere ? everywhere.outlets : locations
     const stock = everywhere ? everywhere.onHand : onHand

     const all: Row[] = (everywhere ? everywhere.items : items).map((item) => {
          const at = stock[item.id] ?? {}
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
     const valueOf = (r: Row, v = r.total) => Math.max(0, v) * r.averageCost
     const sumValue = (list: Row[], at?: number) =>
          list.reduce((sum, r) => sum + valueOf(r, at === undefined ? r.total : (r.at[at] ?? 0)), 0)
     const totalValue = sumValue(all)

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
          ...columnsFor.map((l): TableColumn<Row> => ({
               id: `location-${l.id}`,
               header: l.name,
               align: 'right',
               cell: (r) => {
                    const v = r.at[l.id] ?? 0
                    // All outlets: an outlet that doesn't keep it (and holds none) shows "—", not 0
                    if (r.outlets && !r.outlets.includes(l.id) && r.at[l.id] === undefined) {
                         const notKept = interpolate(m.outletScope.notKept, { outlet: l.name })
                         return (
                              <span title={notKept} className="text-ink-3">
                                   —<span className="sr-only">{notKept}</span>
                              </span>
                         )
                    }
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
               cell: (r) => money(valueOf(r)),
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
                         {everywhere ? m.introAll : interpolate(m.intro, { branch })}
                    </p>
                    <OutletScope
                         outlets={outletCount}
                         everywhere={!!everywhere}
                         hereHref={listHref(APP_ROUTES.inventoryStock, {
                              tab: query.tab,
                              q: query.q,
                         })}
                         allHref={listHref(APP_ROUTES.inventoryStock, {
                              tab: query.tab,
                              q: query.q,
                              outlets: 'all',
                         })}
                         labels={{
                              label: m.outletScope.label,
                              here: interpolate(m.outletScope.here, { outlet: branch }),
                              all: m.outletScope.all,
                         }}
                    />
                    {ready && (
                         <p className="tabular text-sm font-semibold text-ink">
                              {interpolate(everywhere ? m.valueAll : m.value, {
                                   amount: money(totalValue),
                              })}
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
                              {(everywhere ? everywhere.items : items).length === 0 && (
                                   <Link
                                        href={APP_ROUTES.stockItems}
                                        className="text-brand-700 underline"
                                   >
                                        {m.addItems}
                                   </Link>
                              )}
                              {!everywhere && locations.length === 0 && (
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
                                   href: listHref(APP_ROUTES.inventoryStock, {
                                        tab,
                                        q: query.q,
                                        ...scope,
                                   }),
                              })),
                         }}
                         search={{
                              action: APP_ROUTES.inventoryStock,
                              placeholder: m.searchPlaceholder,
                              defaultValue: query.q,
                              name: 'q',
                              keep: {
                                   tab: query.tab === 'all' ? undefined : query.tab,
                                   ...scope,
                              },
                         }}
                    >
                         <TokScanTable
                              columns={columns}
                              rows={rows}
                              rowKey={(r) => r.id}
                              empty={query.q || query.tab !== 'all' ? m.noMatch : m.noItems}
                              caption={everywhere ? m.tableCaptionAll : m.tableCaption}
                              totals={{
                                   item: interpolate(m.totalValue, {
                                        count: localizeDigits(rows.length, locale),
                                   }),
                                   ...Object.fromEntries(
                                        columnsFor.map((l) => [
                                             `location-${l.id}`,
                                             money(sumValue(rows, l.id)),
                                        ]),
                                   ),
                                   value: (
                                        <span className="font-semibold text-ink">
                                             {money(sumValue(rows))}
                                        </span>
                                   ),
                              }}
                         />
                    </TokScanList>
               )}

               {!everywhere && (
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
                              />
                         </div>
                    </section>
               )}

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
