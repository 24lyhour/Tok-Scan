'use client'

import { Palette, Plus, UtensilsCrossed } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { OutletScope } from '@/shared/components/outlet-scope'
import { TableCard, TableSearch, TableTabs } from '@/shared/components/tok-scan-table'
import { interpolate, localizeDigits } from '@/shared/i18n/format'

import type { MenuCategory, MenuDish, MenuQuery, MenuSummary, MenuTable } from '../../types'
import { CategoryFormModal } from '../category/form'
import type { MenuData } from '../data'
import { DishFormModal } from '../dish/form'
import { ExportMenuButton } from '../export/export-button'
import { ImportMenuButton } from '../import/import-button'
import { type PreviewTable, PreviewGuestButton } from './preview-guest-button'
import { MenuFormModal } from '../menus/form'
import { MENU_TABS, menuHref } from '../query'
import { CategoriesPanel } from './categories-panel'
import { DishesTable } from './dishes-table'
import { MenusBar } from './menus-bar'
import { MenusTable } from '../../menus/components/menus-table'
import type { MenuRow } from '../../menus/query'

type Editing<T> = { open: boolean; item?: T }

/**
 * The Menu page's interactive part (guide p.9): categories panel + dishes table, and the one
 * modal / drawer that is open. Filters live in the URL; saving refreshes the page data.
 */
export function MenuWorkspace({
     data,
     query,
     base,
     canEdit,
     exchangeRate,
     design,
     menuRows,
     tables,
     outletName,
     previewTables,
}: {
     data: MenuData
     query: MenuQuery
     base: string
     canEdit: boolean
     exchangeRate: number
     /** Link to Menu design (how guests see the menu) */
     design: { href: string; label: string }
     /** The menus table ("All menus"): each menu with its categories and whether it's on now */
     menuRows: MenuRow[]
     /** This branch's dining tables (the menu drawer's "Tables") */
     tables: MenuTable[]
     outletName: string
     /** This branch's tables with their guest page in preview mode (Preview as guest) */
     previewTables: PreviewTable[]
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.dishes
     const [category, setCategory] = useState<Editing<MenuCategory>>({ open: false })
     const [dish, setDish] = useState<Editing<MenuDish>>({ open: false })
     const [menu, setMenu] = useState<Editing<MenuSummary>>({ open: false })
     const hasCategories = data.categories.length > 0
     // With menus, "All menus" shows them as a table; a menu shows its categories + products
     const overview = data.menus.length > 0 && query.menu === null
     const addDish = () => setDish({ open: true })
     const addCategory = () => setCategory({ open: true })
     const secondaryButton =
          'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper'

     const addDishButton = canEdit && (
          <button
               type="button"
               onClick={addDish}
               disabled={!hasCategories}
               title={hasCategories ? undefined : copy.needCategory}
               className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
               <Plus aria-hidden className="size-4" />
               {copy.add}
          </button>
     )

     return (
          <div className="space-y-4">
               {/* Page actions — always visible (guide p.9: "+ Add product") */}
               <div className="flex flex-wrap items-end justify-between gap-3">
                    <p className="max-w-2xl text-sm text-ink-3">{m.intro}</p>
                    <div className="flex flex-wrap gap-2">
                         {/* Preview as guest (decided 2026-12-07): the real guest page, ordering off */}
                         <PreviewGuestButton tables={previewTables} />
                         <Link href={design.href} className={secondaryButton}>
                              <Palette aria-hidden className="size-4 text-brand-700" />
                              {design.label}
                         </Link>
                         {/* Import from Excel (decided 2026-12-07): many dishes at once */}
                         {canEdit && <ExportMenuButton />}
                         {canEdit && <ImportMenuButton />}
                         {canEdit && (
                              <button
                                   type="button"
                                   onClick={addCategory}
                                   className={secondaryButton}
                              >
                                   <Plus aria-hidden className="size-4" />
                                   {m.categories.add}
                              </button>
                         )}
                         {addDishButton}
                    </div>
               </div>
               {/* Available in (decided 2026-12-13): this outlet's dishes, or every outlet's */}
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
               <MenusBar
                    menus={data.menus}
                    limit={data.menuLimit}
                    query={query}
                    base={base}
                    canEdit={canEdit}
                    onAdd={() => setMenu({ open: true })}
                    onEdit={(item) => setMenu({ open: true, item })}
               />
               {overview ? (
                    // "All menus": the table of menus — pick one to see its categories and products
                    <MenusTable
                         rows={menuRows}
                         menuBase={base}
                         canEdit={canEdit}
                         onEdit={(item) => setMenu({ open: true, item })}
                         empty={m.menus.emptyHint}
                    />
               ) : (
                    <div className="grid items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
                         <CategoriesPanel
                              categories={data.categories}
                              query={query}
                              base={base}
                              total={data.totalDishes}
                              canEdit={canEdit}
                              onAdd={addCategory}
                              onEdit={(item) => setCategory({ open: true, item })}
                         />

                         {data.totalDishes === 0 ? (
                              <section className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-white px-6 py-14 text-center">
                                   <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                                        <UtensilsCrossed aria-hidden className="size-6" />
                                   </span>
                                   <h2 className="mt-4 text-lg font-bold text-ink">
                                        {copy.firstTitle}
                                   </h2>
                                   <p className="mt-1 max-w-sm text-sm text-ink-3">
                                        {hasCategories ? copy.firstBodyReady : copy.firstBody}
                                   </p>
                                   {canEdit && (
                                        <div className="mt-5 flex flex-wrap justify-center gap-2">
                                             {!hasCategories && (
                                                  <button
                                                       type="button"
                                                       onClick={addCategory}
                                                       className={secondaryButton}
                                                  >
                                                       <Plus aria-hidden className="size-4" />
                                                       {m.categories.add}
                                                  </button>
                                             )}
                                             {addDishButton}
                                        </div>
                                   )}
                              </section>
                         ) : (
                              <TableCard>
                                   <TableTabs
                                        label={copy.columns.status}
                                        active={query.tab}
                                        tabs={MENU_TABS.map((tab) => ({
                                             id: tab,
                                             label: copy.tabs[tab],
                                             count: localizeDigits(data.tabCounts[tab], locale),
                                             href: menuHref(base, query, { tab }),
                                        }))}
                                   />
                                   <TableSearch
                                        action={base}
                                        placeholder={copy.search}
                                        defaultValue={query.q}
                                        keep={{
                                             category: query.category
                                                  ? String(query.category)
                                                  : undefined,
                                             tab: query.tab === 'all' ? undefined : query.tab,
                                             outlets: query.everywhere ? 'all' : undefined,
                                        }}
                                   />
                                   <DishesTable
                                        dishes={data.dishes}
                                        categories={data.categories}
                                        canEdit={canEdit}
                                        onEdit={(item) => setDish({ open: true, item })}
                                        // Every outlet's dishes: "Not at <outlet>" on the others
                                        notHere={
                                             query.everywhere && data.branches.length > 1
                                                  ? { outlet: data.outletId, name: outletName }
                                                  : null
                                        }
                                   />
                              </TableCard>
                         )}
                    </div>
               )}

               {canEdit && (
                    <>
                         <CategoryFormModal
                              key={`category-${category.item?.id ?? `new-${query.menu ?? 'all'}`}`}
                              isOpen={category.open}
                              onOpenChange={(open) => setCategory((c) => ({ ...c, open }))}
                              category={category.item}
                              menus={data.menus}
                              defaultMenu={query.menu}
                              outlets={data.branches}
                              currentOutlet={data.outletId}
                         />
                         <MenuFormModal
                              key={`menu-${menu.item?.id ?? 'new'}`}
                              isOpen={menu.open}
                              onOpenChange={(open) => setMenu((x) => ({ ...x, open }))}
                              menu={menu.item}
                              categories={data.allCategories}
                              tables={tables}
                              menus={data.menus}
                              outletName={outletName}
                         />
                         <DishFormModal
                              key={`dish-${dish.item?.id ?? 'new'}`}
                              isOpen={dish.open}
                              onOpenChange={(open) => setDish((d) => ({ ...d, open }))}
                              dish={dish.item}
                              categories={data.categories}
                              // The category being viewed, else the first one — never an empty
                              // "Choose a category" (Save would stay disabled with one category)
                              defaultCategory={query.category ?? data.categories[0]?.id}
                              exchangeRate={exchangeRate}
                              branches={data.branches}
                              currentOutlet={data.outletId}
                         />
                    </>
               )}
          </div>
     )
}
