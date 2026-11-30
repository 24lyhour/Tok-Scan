'use client'

import { Pencil, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { FormAlert } from '@/shared/components/form'
import { TokScanList, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { StatusPill } from '@/shared/components/ui/status-pill'
import { localizeDigits, plural } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'

import type { MenuCategory, MenuSummary } from '../../types'
import { CATEGORY_TABS, type CategoriesQuery, categoriesHref, type CategoryTab } from '../query'
import { CategoryFormModal } from '../../menu/category/form'
import { CategoryDeleteButton } from '../../menu/components/category-delete-button'

/**
 * Categories page (sidebar → Categories): every category with its names in each language and its
 * products; add, rename, delete. Order here = order on the guest menu.
 */
export function CategoriesWorkspace({
     categories,
     counts,
     query,
     base,
     menus,
     canEdit,
     productsBase,
}: {
     /** The categories of the current tab + search */
     categories: MenuCategory[]
     /** How many each status tab shows */
     counts: Record<CategoryTab, number>
     query: CategoriesQuery
     /** This page's URL (tabs and search link to it) */
     base: string
     /** The restaurant's menus (Lunch, Dinner…) */
     menus: MenuSummary[]
     canEdit: boolean
     /** Products page URL (each category links to it, filtered) */
     productsBase: string
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.categoriesPage
     const [editing, setEditing] = useState<{ open: boolean; item?: MenuCategory }>({
          open: false,
     })
     const [error, setError] = useState<string | null>(null)

     const columns: TableColumn<MenuCategory>[] = [
          {
               id: 'name',
               header: copy.columns.name,
               cell: (c) => (
                    <span className="min-w-0">
                         <span className="block font-semibold text-ink">{c.name.en}</span>
                         {(c.name.km || c.name.zh) && (
                              <span className="block truncate text-xs text-ink-3">
                                   {[c.name.km, c.name.zh].filter(Boolean).join(' · ')}
                              </span>
                         )}
                    </span>
               ),
          },
          ...(menus.length > 0
               ? [
                      {
                           id: 'menus',
                           header: copy.columns.menus,
                           cell: (c: MenuCategory) =>
                                c.menus.length === 0 ? (
                                     <span className="text-sm text-ink-3">{m.menus.all}</span>
                                ) : (
                                     <span className="text-sm text-ink-2">
                                          {menus
                                               .filter((x) => c.menus.includes(x.id))
                                               .map((x) => pickText(x.name, locale))
                                               .join(' · ')}
                                     </span>
                                ),
                      },
                 ]
               : []),
          {
               id: 'products',
               header: copy.columns.products,
               cell: (c) => (
                    <Link
                         href={`${productsBase}?category=${c.id}`}
                         className="text-sm font-semibold text-brand-700 hover:underline"
                    >
                         {plural(locale, c.dishes, m.categories.dishes)}
                    </Link>
               ),
          },
          {
               id: 'status',
               header: copy.columns.status,
               cell: (c) =>
                    c.status === 'hidden' ? (
                         <StatusPill tone="neutral">{copy.status.hidden}</StatusPill>
                    ) : (
                         <StatusPill tone="success">{copy.status.active}</StatusPill>
                    ),
          },
          ...(canEdit
               ? [
                      {
                           id: 'actions',
                           header: copy.columns.actions,
                           srOnlyHeader: true,
                           align: 'right' as const,
                           className: 'w-24',
                           cell: (c: MenuCategory) => (
                                <span className="flex justify-end gap-1">
                                     <button
                                          type="button"
                                          onClick={() => setEditing({ open: true, item: c })}
                                          aria-label={`${m.categories.edit} · ${pickText(c.name, locale)}`}
                                          className="flex size-7 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-ink"
                                     >
                                          <Pencil aria-hidden className="size-3.5" />
                                     </button>
                                     <CategoryDeleteButton category={c} onError={setError} />
                                </span>
                           ),
                      },
                 ]
               : []),
     ]

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-end justify-between gap-3">
                    <p className="max-w-2xl text-sm text-ink-3">{copy.intro}</p>
                    {canEdit && (
                         <button
                              type="button"
                              onClick={() => setEditing({ open: true })}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <Plus aria-hidden className="size-4" />
                              {m.categories.add}
                         </button>
                    )}
               </div>
               <FormAlert message={error ?? undefined} />
               <TokScanList
                    tabs={{
                         label: copy.columns.status,
                         active: query.tab,
                         items: CATEGORY_TABS.map((tab) => ({
                              id: tab,
                              label: copy.tabs[tab],
                              count: localizeDigits(counts[tab], locale),
                              href: categoriesHref(base, query, { tab }),
                         })),
                    }}
                    search={{
                         action: base,
                         placeholder: copy.search,
                         defaultValue: query.q,
                         keep: { tab: query.tab === 'all' ? undefined : query.tab },
                    }}
               >
                    <TokScanTable
                         rows={categories}
                         rowKey={(c) => c.id}
                         columns={columns}
                         empty={counts.all === 0 && !query.q ? m.categories.empty : copy.noMatch}
                    />
               </TokScanList>
               {canEdit && (
                    <CategoryFormModal
                         key={editing.item?.id ?? 'new'}
                         isOpen={editing.open}
                         onOpenChange={(open) => setEditing((e) => ({ ...e, open }))}
                         category={editing.item}

                         menus={menus}
                    />
               )}
          </div>
     )
}
