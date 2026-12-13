'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { TokScanList } from '@/shared/components/tok-scan-table'
import { interpolate, localizeDigits } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { Select } from '@/shared/components/form'
import { OutletScope } from '@/shared/components/outlet-scope'

import type { MenuDish, MenuQuery } from '../../types'
import { DishesTable } from '../../menu/components/dishes-table'
import type { MenuData } from '../../menu/data'
import { DishFormModal } from '../../menu/dish/form'
import { ExportMenuButton } from '../../menu/export/export-button'
import { ImportMenuButton } from '../../menu/import/import-button'
import { MENU_TABS, menuHref } from '../../menu/query'
import { ProductsBulkBar } from './bulk-bar'

/**
 * Products page (sidebar → Products): every product of the restaurant in one table — status tabs,
 * search, a category filter, Add / edit drawer. Filters live in the URL.
 */
export function ProductsWorkspace({
     data,
     query,
     base,
     canEdit,
     exchangeRate,
     outletName,
}: {
     data: MenuData
     query: MenuQuery
     base: string
     canEdit: boolean
     exchangeRate: number
     /** The outlet the owner works in (This outlet · All outlets) */
     outletName: string
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.dishes
     const router = useRouter()
     const [editing, setEditing] = useState<{ open: boolean; item?: MenuDish }>({ open: false })
     const hasCategories = data.categories.length > 0
     // Ticked dishes for bulk actions — only those still in the list (tabs, search, filter)
     const [ticked, setTicked] = useState<Set<string | number>>(new Set())
     const selectedIds = useMemo(
          () => data.dishes.map((d) => d.id).filter((id) => ticked.has(id)),
          [data.dishes, ticked],
     )

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-end justify-between gap-3">
                    <p className="max-w-2xl text-sm text-ink-3">{m.productsPage.intro}</p>
                    {canEdit && (
                         <div className="flex flex-wrap gap-2">
                              {/* Export / Import from Excel (decided 2026-12-07): many dishes at once */}
                              <ExportMenuButton />
                              <ImportMenuButton />
                              <button
                                   type="button"
                                   onClick={() => setEditing({ open: true })}
                                   disabled={!hasCategories}
                                   title={hasCategories ? undefined : copy.needCategory}
                                   className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                   <Plus aria-hidden className="size-4" />
                                   {copy.add}
                              </button>
                         </div>
                    )}
               </div>

               <OutletScope
                    outlets={data.branches.length}
                    everywhere={query.everywhere}
                    hereHref={menuHref(base, query, { everywhere: false, category: null })}
                    allHref={menuHref(base, query, { everywhere: true })}
                    labels={{
                         label: m.outletScope.label,
                         here: interpolate(m.outletScope.here, { outlet: outletName }),
                         all: m.outletScope.all,
                    }}
               />
               <TokScanList
                    tabs={{
                         label: copy.columns.status,
                         active: query.tab,
                         items: MENU_TABS.map((tab) => ({
                              id: tab,
                              label: copy.tabs[tab],
                              count: localizeDigits(data.tabCounts[tab], locale),
                              href: menuHref(base, query, { tab }),
                         })),
                    }}
                    search={{
                         action: base,
                         placeholder: copy.search,
                         defaultValue: query.q,
                         keep: {
                              tab: query.tab === 'all' ? undefined : query.tab,
                              category: query.category ? String(query.category) : undefined,
                              outlets: query.everywhere ? 'all' : undefined,
                         },
                    }}
                    filters={
                         <>
                              <label className="sr-only" htmlFor="products-category">
                                   {m.productsPage.category}
                              </label>
                              <Select
                                   id="products-category"
                                   name="category"
                                   defaultValue={query.category ?? ''}
                                   // A plain GET filter: changing it reloads the list
                                   onChange={(e) => {
                                        const category = Number(e.currentTarget.value) || null
                                        router.push(menuHref(base, query, { category }))
                                   }}
                                   className="h-10 rounded-xl border border-line bg-white px-3 text-sm text-ink"
                              >
                                   <option value="">{m.productsPage.allCategories}</option>
                                   {data.categories.map((c) => (
                                        <option key={c.id} value={c.id}>
                                             {pickText(c.name, locale)} ({c.dishes})
                                        </option>
                                   ))}
                              </Select>
                         </>
                    }
               >
                    {canEdit && selectedIds.length > 0 && (
                         <ProductsBulkBar
                              ids={selectedIds}
                              categories={data.categories}
                              onDone={() => setTicked(new Set())}
                         />
                    )}
                    <DishesTable
                         dishes={data.dishes}
                         categories={data.categories}
                         canEdit={canEdit}
                         onEdit={(item) => setEditing({ open: true, item })}
                         notHere={
                              query.everywhere && data.branches.length > 1
                                   ? { outlet: data.outletId, name: outletName }
                                   : null
                         }
                         selection={
                              canEdit
                                   ? {
                                          selected: ticked,
                                          onChange: setTicked,
                                          allLabel: copy.bulk.selectAll,
                                          rowLabel: (d) =>
                                               interpolate(copy.bulk.select, {
                                                    name: pickText(d.name, locale),
                                               }),
                                     }
                                   : undefined
                         }
                    />
               </TokScanList>

               {canEdit && (
                    <DishFormModal
                         key={editing.item?.id ?? 'new'}
                         isOpen={editing.open}
                         onOpenChange={(open) => setEditing((e) => ({ ...e, open }))}
                         dish={editing.item}
                         categories={data.categories}
                         defaultCategory={query.category ?? data.categories[0]?.id}
                         exchangeRate={exchangeRate}
                         branches={data.branches}
                         currentOutlet={data.outletId}
                    />
               )}
          </div>
     )
}
