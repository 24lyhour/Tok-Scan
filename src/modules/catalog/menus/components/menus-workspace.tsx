'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { localizeDigits } from '@/shared/i18n/format'

import type { MenuCategory, MenuSummary, MenuTable } from '../../types'
import { MenuFormModal } from '../../menu/menus/form'
import {
     MENU_LIST_TABS,
     type MenuListTab,
     type MenuRow,
     type MenusQuery,
     menusHref,
} from '../query'
import { MenusTable } from './menus-table'

/**
 * Menus page (sidebar → Menus): every menu in one table — names, when, categories, showing now,
 * default; add, edit, make default, delete. Clicking the categories count opens Menu Management
 * filtered to that menu.
 */
export function MenusWorkspace({
     rows,
     counts,
     total,
     limit,
     query,
     base,
     menuBase,
     canEdit,
     menus,
     categories,
     tables,
     outletName,
}: {
     rows: MenuRow[]
     counts: Record<MenuListTab, number>
     /** How many menus the restaurant has (for the plan limit) */
     total: number
     limit: number | null
     query: MenusQuery
     base: string
     /** Menu Management URL (`?menu=<id>` shows one menu) */
     menuBase: string
     canEdit: boolean
     /** For the menu drawer: every menu, every category, this branch's tables */
     menus: MenuSummary[]
     categories: MenuCategory[]
     tables: MenuTable[]
     outletName: string
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.menusPage
     const [editing, setEditing] = useState<{ open: boolean; item?: MenuSummary }>({ open: false })
     const full = limit !== null && total >= limit

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-end justify-between gap-3">
                    <p className="max-w-2xl text-sm text-ink-3">{copy.intro}</p>
                    {canEdit && (
                         <button
                              type="button"
                              onClick={() => setEditing({ open: true })}
                              disabled={full}
                              title={full ? m.menus.limitReached : undefined}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45"
                         >
                              <Plus aria-hidden className="size-4" />
                              {m.menus.add}
                              {limit !== null && (
                                   <span className="tabular text-xs font-normal text-white/75">
                                        {localizeDigits(total, locale)}/
                                        {localizeDigits(limit, locale)}
                                   </span>
                              )}
                         </button>
                    )}
               </div>
               {full && <p className="text-sm text-saffron-600">{m.menus.limitReached}</p>}

               <MenusTable
                    rows={rows}
                    menuBase={menuBase}
                    canEdit={canEdit}
                    onEdit={(item) => setEditing({ open: true, item })}
                    empty={total === 0 ? m.menus.emptyHint : copy.noMatch}
                    tabs={{
                         label: copy.columns.status,
                         active: query.tab,
                         items: MENU_LIST_TABS.map((tab) => ({
                              id: tab,
                              label: copy.tabs[tab],
                              count: localizeDigits(counts[tab], locale),
                              href: menusHref(base, query, { tab }),
                         })),
                    }}
                    search={{
                         action: base,
                         placeholder: copy.search,
                         defaultValue: query.q,
                         keep: { tab: query.tab === 'all' ? undefined : query.tab },
                    }}
               />

               {canEdit && (
                    <MenuFormModal
                         key={`menu-${editing.item?.id ?? 'new'}`}
                         isOpen={editing.open}
                         onOpenChange={(open) => setEditing((e) => ({ ...e, open }))}
                         menu={editing.item}
                         categories={categories}
                         tables={tables}
                         menus={menus}
                         outletName={outletName}
                    />
               )}
          </div>
     )
}
