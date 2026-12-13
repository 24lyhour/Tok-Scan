'use client'

import { ImageIcon } from 'lucide-react'
import Link from 'next/link'

import { useTranslations } from '@/i18n/client'
import { SegmentedLinks } from '@/shared/components/segmented-links'
import { TokScanList, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate, localizeDigits } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { listHref } from '@/shared/lib/list-query'
import { cn } from '@/shared/lib/utils'

import type { ProductStockRow } from '../../types/product-stock'
import {
     PRODUCT_STOCK_TABS,
     type ProductStockQuery,
     type ProductStockTab,
     SOLD_PERIODS,
     type SoldPeriod,
} from '../query'

const qty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 })

const IN_TAB: Record<ProductStockTab, (r: ProductStockRow) => boolean> = {
     all: () => true,
     low: (r) => r.low && r.portions !== 0 && r.portions !== null,
     out: (r) => r.portions === 0,
     missing: (r) => r.portions === null,
}

/** None left first, then low, then the fewest portions; dishes without a recipe last */
const rank = (r: ProductStockRow) =>
     r.portions === null
          ? Infinity
          : r.portions === 0
            ? -2
            : r.low
              ? -1 + r.portions / 1e9
              : r.portions

/**
 * Inventory → Products in the shared tok-scan list: each dish, the portions left (from the sales
 * location), the portions sold today / in 7 days (POS + QR menu — stock out), the item that limits
 * it, Low / Out marks; tabs with counts, search, pages, a total of what was sold.
 */
export function ProductStockWorkspace({
     rows: all,
     salesLocation,
     query,
     branch,
     period,
}: {
     rows: ProductStockRow[]
     salesLocation: string | null
     query: ProductStockQuery
     branch: string
     /** The Sold column's days */
     period: SoldPeriod
}) {
     const { m, locale } = useTranslations('inventoryProducts')
     const units = useTranslations('inventoryStockItems').m.units
     const n = (v: number) => localizeDigits(v, locale)
     const search = query.q.toLowerCase()
     /** A link of this page keeping the other filters (the Sold days too) */
     const href = (change: { tab?: ProductStockTab; sold?: SoldPeriod }) => {
          const base = listHref(APP_ROUTES.inventoryProducts, {
               tab: change.tab ?? query.tab,
               q: query.q,
          })
          const sold = change.sold ?? period
          return sold === 'today' ? base : `${base}${base.includes('?') ? '&' : '?'}sold=${sold}`
     }
     const rows = all
          .filter(
               (r) =>
                    IN_TAB[query.tab](r) &&
                    (!search ||
                         [r.product.name.en, r.product.name.km, r.product.name.zh].some((t) =>
                              t?.toLowerCase().includes(search),
                         )),
          )
          .sort((a, b) => rank(a) - rank(b))

     const columns: TableColumn<ProductStockRow>[] = [
          {
               id: 'product',
               header: m.columns.product,
               cell: (r) => (
                    <span className="flex flex-wrap items-center gap-2">
                         <span className="flex aspect-4/3 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-paper text-ink-3">
                              {r.product.photo ? (
                                   // eslint-disable-next-line @next/next/no-img-element -- stored photo (local or blob storage)
                                   <img
                                        src={r.product.photo}
                                        alt=""
                                        className="size-full object-cover"
                                   />
                              ) : (
                                   <ImageIcon aria-hidden className="size-4" />
                              )}
                         </span>
                         <span className="font-medium text-ink">
                              {pickText(r.product.name, locale)}
                         </span>
                         {r.product.draft && (
                              <span className="rounded-full bg-paper px-2 py-0.5 text-xs text-ink-3">
                                   {m.draft}
                              </span>
                         )}
                    </span>
               ),
          },
          {
               id: 'category',
               header: m.columns.category,
               className: 'text-ink-2',
               cell: (r) => (r.category ? pickText(r.category, locale) : '—'),
          },
          {
               id: 'portions',
               header: m.columns.portions,
               align: 'right',
               cell: (r) =>
                    r.portions === null ? (
                         <span className="text-ink-3">—</span>
                    ) : (
                         <span className="inline-flex items-center gap-2">
                              {r.portions === 0 ? (
                                   <span className="rounded-full bg-error/10 px-2 py-0.5 text-xs font-semibold text-error">
                                        {m.out}
                                   </span>
                              ) : (
                                   r.low && (
                                        <span className="rounded-full bg-saffron-50 px-2 py-0.5 text-xs font-semibold text-ink-2">
                                             {m.low}
                                        </span>
                                   )
                              )}
                              <span
                                   className={cn(
                                        'tabular font-semibold',
                                        r.portions === 0 ? 'text-error' : 'text-ink',
                                   )}
                              >
                                   {n(r.portions)}
                              </span>
                         </span>
                    ),
          },
          {
               id: 'sold',
               header: m.columns.sold[period],
               align: 'right',
               cell: (r) => (
                    <span
                         className={cn(
                              'tabular',
                              r.sold > 0 ? 'font-semibold text-ink' : 'text-ink-3',
                         )}
                    >
                         {n(r.sold)}
                    </span>
               ),
          },
          {
               id: 'limit',
               header: m.columns.limit,
               cell: (r) =>
                    r.limit ? (
                         <span className="text-ink-2">
                              {pickText(r.limit.name, locale)}{' '}
                              <span
                                   className={cn(
                                        'whitespace-nowrap',
                                        r.limit.onHand < 0 ? 'text-error' : 'text-ink-3',
                                   )}
                              >
                                   {interpolate(m.onHand, {
                                        quantity: `${qty(r.limit.onHand)} ${units[r.limit.baseUnit]}`,
                                   })}
                              </span>
                         </span>
                    ) : (
                         <Link
                              href={listHref(APP_ROUTES.inventoryRecipes, {
                                   tab: 'missing',
                                   q: r.product.name.en,
                              })}
                              className="text-sm font-semibold text-brand-700 underline"
                         >
                              {m.setRecipe}
                         </Link>
                    ),
          },
     ]

     return (
          <div className="space-y-4">
               <p className="text-sm text-ink-2">
                    {salesLocation
                         ? interpolate(m.intro, { branch, location: salesLocation })
                         : m.noSalesLocation}{' '}
                    {!salesLocation && (
                         <Link
                              href={APP_ROUTES.stockLocations}
                              className="font-semibold text-brand-700 underline"
                         >
                              {m.chooseSalesLocation}
                         </Link>
                    )}
               </p>
               <SegmentedLinks
                    label={m.soldLabel}
                    testId="sold-period"
                    items={SOLD_PERIODS.map((p) => ({
                         href: href({ sold: p }),
                         label: m.soldPeriods[p],
                         active: p === period,
                    }))}
               />
               <TokScanList
                    tabs={{
                         label: m.tabsLabel,
                         active: query.tab,
                         items: PRODUCT_STOCK_TABS.map((tab) => ({
                              id: tab,
                              label: m.tabs[tab],
                              count: n(all.filter(IN_TAB[tab]).length),
                              href: href({ tab }),
                         })),
                    }}
                    search={{
                         action: APP_ROUTES.inventoryProducts,
                         placeholder: m.searchPlaceholder,
                         defaultValue: query.q,
                         name: 'q',
                         keep: {
                              tab: query.tab === 'all' ? undefined : query.tab,
                              sold: period === 'today' ? undefined : period,
                         },
                    }}
               >
                    <TokScanTable
                         columns={columns}
                         rows={rows}
                         rowKey={(r) => r.product.id}
                         empty={query.q || query.tab !== 'all' ? m.noMatch : m.noProducts}
                         caption={m.tableCaption}
                         // Sold adds up: portions of the dishes shown (tab + search)
                         totals={{
                              product: interpolate(m.totalDishes, { count: n(rows.length) }),
                              sold: n(rows.reduce((sum, r) => sum + r.sold, 0)),
                         }}
                    />
               </TokScanList>
          </div>
     )
}
