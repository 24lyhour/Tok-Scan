'use client'

import { Clock, List, Pencil, Plus, Star } from 'lucide-react'
import Link from 'next/link'

import { useTranslations } from '@/i18n/client'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { localizeDigits } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'

import type { MenuQuery, MenuSummary } from '../../types'
import { menuHref } from '../query'
import { MenuDeleteButton } from './menu-delete-button'
import { useScheduleLabel } from './schedule-label'

/**
 * Menus (Lunch, Dinner…) above the categories: pick one to see only its categories; add, edit,
 * delete. "+ Add menu" shows the plan's limit (free trial / Starter: 3).
 */
export function MenusBar({
     menus,
     limit,
     query,
     base,
     canEdit,
     onAdd,
     onEdit,
}: {
     menus: MenuSummary[]
     limit: number | null
     query: MenuQuery
     base: string
     canEdit: boolean
     onAdd: () => void
     onEdit: (menu: MenuSummary) => void
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.menus
     const scheduleLabel = useScheduleLabel()
     const full = limit !== null && menus.length >= limit
     const chip = (active: boolean) =>
          cn(
               'inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm',
               active
                    ? 'border-brand-700 bg-brand-50 font-semibold text-brand-800'
                    : 'border-line bg-white text-ink-2 hover:bg-paper',
          )

     return (
          <section aria-label={copy.title} className="rounded-2xl border border-line bg-white p-3">
               <div className="flex flex-wrap items-center gap-2">
                    <span className="px-1 text-sm font-semibold text-ink">{copy.title}</span>
                    <Link
                         href={menuHref(base, query, { menu: null, category: null })}
                         aria-current={query.menu === null ? 'page' : undefined}
                         className={chip(query.menu === null)}
                    >
                         {copy.all}
                    </Link>
                    {menus.map((menu) => {
                         const active = query.menu === menu.id
                         const name = pickText(menu.name, locale)
                         return (
                              <span key={menu.id} className="inline-flex items-center gap-0.5">
                                   <Link
                                        href={menuHref(base, query, {
                                             menu: menu.id,
                                             category: null,
                                        })}
                                        aria-current={active ? 'page' : undefined}
                                        className={chip(active)}
                                   >
                                        {menu.isDefault && (
                                             <Star
                                                  aria-label={copy.default}
                                                  className="size-3.5 fill-saffron-500 text-saffron-500"
                                             />
                                        )}
                                        <span>{name}</span>
                                        <span className="inline-flex items-center gap-1 text-xs font-normal text-ink-3">
                                             <Clock aria-hidden className="size-3" />
                                             {scheduleLabel(menu.schedule)}
                                        </span>
                                   </Link>
                                   {canEdit && active && (
                                        <>
                                             <button
                                                  type="button"
                                                  onClick={() => onEdit(menu)}
                                                  aria-label={`${copy.edit} · ${name}`}
                                                  title={copy.edit}
                                                  className="flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-ink"
                                             >
                                                  <Pencil aria-hidden className="size-3.5" />
                                             </button>
                                             <MenuDeleteButton menu={menu} />
                                        </>
                                   )}
                              </span>
                         )
                    })}
                    {canEdit && (
                         <button
                              type="button"
                              onClick={onAdd}
                              disabled={full}
                              title={full ? copy.limitReached : undefined}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-brand-300 px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
                         >
                              <Plus aria-hidden className="size-4" />
                              {copy.add}
                              {limit !== null && (
                                   <span className="tabular text-xs font-normal text-ink-3">
                                        {localizeDigits(menus.length, locale)}/
                                        {localizeDigits(limit, locale)}
                                   </span>
                              )}
                         </button>
                    )}
               </div>
               <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
                    <p className="text-xs text-ink-3">
                         {full
                              ? copy.limitReached
                              : menus.length === 0
                                ? copy.emptyHint
                                : copy.hint}
                    </p>
                    {menus.length > 0 && (
                         <Link
                              href={APP_ROUTES.menuMenus}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                         >
                              <List aria-hidden className="size-3.5" />
                              {copy.viewAll}
                         </Link>
                    )}
               </div>
          </section>
     )
}
