'use client'

import { useRouter } from 'next/navigation'

import { useTranslations } from '@/i18n/client'
import { Select } from '@/shared/components/form'
import { TokScanList } from '@/shared/components/tok-scan-table'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { listHref } from '@/shared/lib/list-query'

import { MovementsTable, signed } from '../../components/movements-table'
import type {
     MovementSums,
     StockItemOption,
     StockLocationOption,
     StockMovementRow,
} from '../../types/stock'
import { MOVEMENT_TABS, MOVEMENTS_PER_PAGE, type MovementsFilter, type MovementTab } from '../query'

/**
 * The Movements tab (Module 17 spec §6) in the shared tok-scan list: tabs by kind with counts (kinds
 * never used are left out), search in the reason, location and item filters, server pages.
 */
export function MovementsWorkspace({
     movements,
     items,
     locations,
     counts,
     total,
     pages,
     sums,
     filter,
}: {
     movements: StockMovementRow[]
     items: StockItemOption[]
     locations: StockLocationOption[]
     counts: Record<MovementTab, number>
     total: number
     pages: number
     sums: MovementSums
     filter: MovementsFilter
}) {
     const { m, locale } = useTranslations('inventoryMovements')
     const kinds = useTranslations('inventoryStock').m.kinds
     const common = useTranslations('common').m
     const units = useTranslations('inventoryStockItems').m.units
     const oneItem = filter.item ? items.find((i) => i.id === filter.item) : undefined
     const router = useRouter()
     const href = (patch: Partial<MovementsFilter>) => {
          const next = { ...filter, page: 1, ...patch }
          return listHref(APP_ROUTES.inventoryMovements, {
               tab: next.tab,
               q: next.q,
               location: next.location,
               item: next.item,
               page: next.page,
          })
     }
     const tabs = MOVEMENT_TABS.filter((t) => t === 'all' || counts[t] > 0 || t === filter.tab)

     return (
          <TokScanList
               tabs={{
                    label: m.tabsLabel,
                    active: filter.tab,
                    items: tabs.map((t) => ({
                         id: t,
                         label: t === 'all' ? m.all : kinds[t],
                         count: localizeDigits(counts[t], locale),
                         href: href({ tab: t }),
                    })),
               }}
               search={{
                    action: APP_ROUTES.inventoryMovements,
                    placeholder: m.searchPlaceholder,
                    defaultValue: filter.q,
                    name: 'q',
                    keep: {
                         tab: filter.tab === 'all' ? undefined : filter.tab,
                         location: filter.location ? String(filter.location) : undefined,
                         item: filter.item ? String(filter.item) : undefined,
                    },
               }}
               filters={
                    <>
                         <Select
                              compact
                              aria-label={m.location}
                              defaultValue={filter.location ?? ''}
                              onChange={(e) =>
                                   router.push(
                                        href({ location: Number(e.currentTarget.value) || null }),
                                   )
                              }
                         >
                              <option value="">{m.allLocations}</option>
                              {locations.map((l) => (
                                   <option key={l.id} value={l.id}>
                                        {l.name}
                                   </option>
                              ))}
                         </Select>
                         <Select
                              compact
                              aria-label={m.item}
                              defaultValue={filter.item ?? ''}
                              onChange={(e) =>
                                   router.push(
                                        href({ item: Number(e.currentTarget.value) || null }),
                                   )
                              }
                         >
                              <option value="">{m.allItems}</option>
                              {items.map((i) => (
                                   <option key={i.id} value={i.id}>
                                        {pickText(i.name, locale)}
                                   </option>
                              ))}
                         </Select>
                    </>
               }
               pagination={{
                    page: filter.page,
                    totalPages: Math.max(1, pages),
                    total,
                    pageSize: MOVEMENTS_PER_PAGE,
                    hrefFor: (page) => href({ page }),
                    labels: common.pager,
                    locale,
               }}
          >
               <MovementsTable
                    movements={movements}
                    items={new Map(items.map((i) => [i.id, i]))}
                    locations={new Map(locations.map((l) => [l.id, l.name]))}
                    paged={false}
                    withValue
                    totals={{
                         at: interpolate(m.totalLines, { count: localizeDigits(total, locale) }),
                         // One item = one unit: only then does adding quantities make sense
                         quantity: oneItem ? (
                              <span className="font-semibold whitespace-nowrap text-ink">
                                   {signed(sums.quantity)} {units[oneItem.baseUnit]}
                              </span>
                         ) : undefined,
                         value: (
                              <span className="font-semibold whitespace-nowrap text-ink">
                                   {formatMoney(sums.value, 'USD', { cents: true })}
                              </span>
                         ),
                    }}
               />
          </TokScanList>
     )
}
