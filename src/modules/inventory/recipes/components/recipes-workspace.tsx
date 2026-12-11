'use client'

import { ChefHat } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { TokScanList, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, localizeDigits } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { type ListQuery, listHref } from '@/shared/lib/list-query'
import { cn } from '@/shared/lib/utils'

import type { RecipeItemOption, RecipeRow } from '../../types/recipe'
import { RecipeFormModal } from '../recipe/form'
import { RECIPE_TABS, type RecipeTab } from '../query'

const hasRecipe = (r: RecipeRow) => r.lines.length > 0
const IN_TAB: Record<RecipeTab, (r: RecipeRow) => boolean> = {
     all: () => true,
     missing: (r) => !hasRecipe(r),
     set: hasRecipe,
}

/**
 * The Recipes tab (Module 17 spec §3.8, §6) in the shared tok-scan list: tabs All / No recipe / With
 * recipe, search a dish; each dish's ingredients, price, cost and margin; Set / Edit recipe (owner,
 * manager).
 */
export function RecipesWorkspace({
     rows,
     items,
     query,
     canEdit,
}: {
     rows: RecipeRow[]
     items: RecipeItemOption[]
     query: ListQuery<RecipeTab>
     canEdit: boolean
}) {
     const { m, locale } = useTranslations('inventoryRecipes')
     const units = useTranslations('inventoryStockItems').m.units
     const [editing, setEditing] = useState<RecipeRow | null>(null)
     const itemById = new Map(items.map((i) => [i.id, i]))
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const noItems = !items.some((i) => !i.archived)
     const search = query.q.toLowerCase()
     const shown = rows.filter(
          (r) =>
               IN_TAB[query.tab](r) &&
               (!search ||
                    [r.product.name.en, r.product.name.km, r.product.name.zh].some((n) =>
                         n?.toLowerCase().includes(search),
                    )),
     )

     const columns: TableColumn<RecipeRow>[] = [
          {
               id: 'dish',
               header: m.columns.dish,
               cell: (r) => (
                    <span className="flex items-center gap-2 font-semibold text-ink">
                         {pickText(r.product.name, locale)}
                         {r.product.draft && (
                              <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-ink-3">
                                   {m.draft}
                              </span>
                         )}
                    </span>
               ),
          },
          {
               id: 'lines',
               header: m.columns.lines,
               className: 'text-ink-2',
               cell: (r) =>
                    hasRecipe(r) ? (
                         r.lines
                              .map((l) => {
                                   const item = itemById.get(l.item)
                                   return item
                                        ? `${pickText(item.name, locale)} ${l.quantity.toLocaleString('en-US')} ${units[item.baseUnit]}`
                                        : '—'
                              })
                              .join(' · ')
                    ) : (
                         <span className="text-ink-3">{m.noRecipe}</span>
                    ),
          },
          {
               id: 'price',
               header: m.columns.price,
               align: 'right',
               className: 'text-ink-2',
               cell: (r) => money(r.product.price),
          },
          {
               id: 'cost',
               header: m.columns.cost,
               align: 'right',
               className: 'text-ink-2',
               cell: (r) => (hasRecipe(r) ? money(r.cost) : '—'),
          },
          {
               id: 'margin',
               header: m.columns.margin,
               align: 'right',
               cell: (r) =>
                    hasRecipe(r) ? (
                         <span
                              className={cn(
                                   'font-semibold whitespace-nowrap',
                                   r.margin.amount < 0 ? 'text-error' : 'text-brand-700',
                              )}
                         >
                              {money(r.margin.amount)}
                              {r.margin.percent !== null && ` · ${r.margin.percent}%`}
                         </span>
                    ) : (
                         '—'
                    ),
          },
          ...(canEdit && !noItems
               ? [
                      {
                           id: 'actions',
                           header: m.columns.actions,
                           srOnlyHeader: true,
                           align: 'right' as const,
                           className: 'w-36',
                           cell: (r: RecipeRow) => {
                                const name = pickText(r.product.name, locale)
                                return (
                                     <button
                                          type="button"
                                          onClick={() => setEditing(r)}
                                          aria-label={`${hasRecipe(r) ? m.edit : m.set} · ${name}`}
                                          className={cn(
                                               'inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap',
                                               hasRecipe(r)
                                                    ? 'border border-line text-ink hover:bg-paper'
                                                    : 'bg-brand-700 text-white hover:bg-brand-800',
                                          )}
                                     >
                                          <ChefHat aria-hidden className="size-4" />
                                          {hasRecipe(r) ? m.edit : m.set}
                                     </button>
                                )
                           },
                      },
                 ]
               : []),
     ]

     return (
          <div className="space-y-4">
               <p className="text-sm text-ink-2">{m.intro}</p>
               {noItems && (
                    <p className="rounded-2xl bg-saffron-50 px-4 py-3 text-sm text-ink">
                         {m.noItems}{' '}
                         <Link
                              href={APP_ROUTES.stockItems}
                              className="font-semibold text-brand-700 underline"
                         >
                              {m.addItems}
                         </Link>
                    </p>
               )}
               <TokScanList
                    tabs={{
                         label: m.filterLabel,
                         active: query.tab,
                         items: RECIPE_TABS.map((t) => ({
                              id: t,
                              label: m.filters[t],
                              count: localizeDigits(rows.filter(IN_TAB[t]).length, locale),
                              href: listHref(APP_ROUTES.inventoryRecipes, { tab: t, q: query.q }),
                         })),
                    }}
                    search={{
                         action: APP_ROUTES.inventoryRecipes,
                         placeholder: m.searchPlaceholder,
                         defaultValue: query.q,
                         name: 'q',
                         keep: { tab: query.tab === 'all' ? undefined : query.tab },
                    }}
               >
                    <TokScanTable
                         columns={columns}
                         rows={shown}
                         rowKey={(r) => r.product.id}
                         empty={rows.length === 0 ? m.noDishes : m.noMatch}
                         caption={m.meta.title}
                    />
               </TokScanList>

               {editing && (
                    <RecipeFormModal
                         key={editing.product.id}
                         row={editing}
                         items={items}
                         onClose={() => setEditing(null)}
                    />
               )}
          </div>
     )
}
