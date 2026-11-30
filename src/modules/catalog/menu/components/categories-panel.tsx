'use client'

import { Pencil, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { plural } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'

import type { MenuCategory, MenuQuery } from '../../types'
import { menuHref } from '../query'
import { CategoryDeleteButton } from './category-delete-button'

/** Left panel (guide p.9): "All dishes" + each category with its dish count; add, rename, delete. */
export function CategoriesPanel({
     categories,
     query,
     base,
     total,
     canEdit,
     onAdd,
     onEdit,
}: {
     categories: MenuCategory[]
     query: MenuQuery
     base: string
     total: number
     canEdit: boolean
     onAdd: () => void
     onEdit: (category: MenuCategory) => void
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.categories
     const [error, setError] = useState<string | null>(null)

     const row = (active: boolean) =>
          cn(
               'flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm',
               active ? 'bg-brand-50 font-semibold text-brand-800' : 'text-ink-2 hover:bg-paper',
          )

     return (
          <aside className="rounded-2xl border border-line bg-white p-3">
               <div className="mb-2 flex items-center justify-between px-1">
                    <h2 className="text-sm font-semibold text-ink">{copy.title}</h2>
                    {canEdit && (
                         <button
                              type="button"
                              onClick={onAdd}
                              aria-label={copy.add}
                              title={copy.add}
                              className="flex size-8 items-center justify-center rounded-lg text-brand-700 hover:bg-brand-50"
                         >
                              <Plus aria-hidden className="size-4" />
                         </button>
                    )}
               </div>
               <ul className="space-y-0.5">
                    <li className="flex items-center gap-1">
                         <Link
                              href={menuHref(base, query, { category: null })}
                              className={row(!query.category)}
                         >
                              <span className="truncate">{copy.all}</span>
                              <span className="tabular text-xs text-ink-3">{total}</span>
                         </Link>
                         {/* Same width as a category's edit + delete, so the counts line up */}
                         {canEdit && <span aria-hidden className="w-15 shrink-0" />}
                    </li>
                    {categories.map((c) => {
                         const name = pickText(c.name, locale)
                         return (
                              <li key={c.id} className="flex items-center gap-1">
                                   <Link
                                        href={menuHref(base, query, { category: c.id })}
                                        className={row(query.category === c.id)}
                                   >
                                        <span className="flex min-w-0 items-center gap-1.5">
                                             <span className="truncate">{name}</span>
                                             {c.status === 'hidden' && (
                                                  <span className="shrink-0 rounded-full bg-paper px-1.5 py-0.5 text-[0.625rem] font-semibold text-ink-3 uppercase">
                                                       {m.categoriesPage.status.hidden}
                                                  </span>
                                             )}
                                        </span>
                                        <span
                                             className="tabular text-xs text-ink-3"
                                             title={plural(locale, c.dishes, copy.dishes)}
                                        >
                                             {c.dishes}
                                        </span>
                                   </Link>
                                   {canEdit && (
                                        <span className="flex w-15 shrink-0 justify-end">
                                             <button
                                                  type="button"
                                                  onClick={() => onEdit(c)}
                                                  aria-label={`${copy.edit} · ${name}`}
                                                  title={copy.edit}
                                                  className="flex size-7 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-ink"
                                             >
                                                  <Pencil aria-hidden className="size-3.5" />
                                             </button>
                                             <CategoryDeleteButton
                                                  category={c}
                                                  onError={setError}
                                             />
                                        </span>
                                   )}
                              </li>
                         )
                    })}
               </ul>
               {categories.length === 0 && (
                    <p className="px-3 py-2 text-xs text-ink-3">{copy.empty}</p>
               )}
               {error && (
                    <p role="alert" className="mt-2 px-1 text-xs text-error">
                         {error}
                    </p>
               )}
          </aside>
     )
}
