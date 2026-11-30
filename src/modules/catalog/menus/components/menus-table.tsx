'use client'

import { Pencil, Star } from 'lucide-react'
import Link from 'next/link'
import { type ComponentProps, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { TokScanList, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { StatusPill } from '@/shared/components/ui/status-pill'
import { plural } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'

import type { MenuSummary } from '../../types'
import { MenuDeleteButton } from '../../menu/components/menu-delete-button'
import { useScheduleLabel } from '../../menu/components/schedule-label'
import { makeDefaultMenu } from '../../menu/menus/actions'
import type { MenuRow } from '../query'

/**
 * The table of menus (Menus page, and "All menus" in Menu Management): names, when, categories,
 * showing now, default; edit, make default, delete. A menu's name / categories open it in Menu
 * Management (`menuBase?menu=<id>`). Status tabs + search are optional (`tabs`, `search`).
 */
export function MenusTable({
     rows,
     menuBase,
     canEdit,
     onEdit,
     empty,
     tabs,
     search,
}: {
     rows: MenuRow[]
     /** Menu Management URL — `?menu=<id>` shows one menu */
     menuBase: string
     canEdit: boolean
     onEdit: (menu: MenuSummary) => void
     /** Shown when there are no rows */
     empty: string
     tabs?: ComponentProps<typeof TokScanList>['tabs']
     search?: ComponentProps<typeof TokScanList>['search']
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.menusPage
     const common = useTranslations('common').m
     const scheduleLabel = useScheduleLabel()
     const [pending, startTransition] = useTransition()

     const makeDefault = (menu: MenuRow) =>
          startTransition(async () => {
               const result = await makeDefaultMenu(menu.id)
               if (result.ok)
                    toast.success(common.toast.saved, { description: pickText(menu.name, locale) })
               else toast.error(m.errors[result.error])
          })

     const columns: TableColumn<MenuRow>[] = [
          {
               id: 'name',
               header: copy.columns.name,
               cell: (r) => (
                    <span className="min-w-0">
                         <Link
                              href={`${menuBase}?menu=${r.id}`}
                              className="flex items-center gap-1.5 font-semibold text-ink hover:text-brand-700 hover:underline"
                         >
                              {r.isDefault && (
                                   <Star
                                        aria-label={m.menus.default}
                                        className="size-3.5 shrink-0 fill-saffron-500 text-saffron-500"
                                   />
                              )}
                              {r.name.en}
                         </Link>
                         {(r.name.km || r.name.zh) && (
                              <span className="block truncate text-xs text-ink-3">
                                   {[r.name.km, r.name.zh].filter(Boolean).join(' · ')}
                              </span>
                         )}
                    </span>
               ),
          },
          {
               id: 'when',
               header: copy.columns.when,
               cell: (r) => <span className="text-sm text-ink-2">{scheduleLabel(r.schedule)}</span>,
          },
          {
               id: 'categories',
               header: copy.columns.categories,
               cell: (r) => (
                    <Link
                         href={`${menuBase}?menu=${r.id}`}
                         className="text-sm font-semibold text-brand-700 hover:underline"
                    >
                         {plural(locale, r.categories, copy.categories)}
                    </Link>
               ),
          },
          {
               id: 'tables',
               header: copy.columns.tables,
               cell: (r) => (
                    <span className="text-sm text-ink-2">
                         {r.tables.length ? r.tables.join(', ') : copy.anyTable}
                    </span>
               ),
          },
          {
               id: 'status',
               header: copy.columns.status,
               cell: (r) =>
                    r.live ? (
                         <StatusPill tone="success">{copy.status.live}</StatusPill>
                    ) : (
                         <StatusPill tone="neutral">{copy.status.off}</StatusPill>
                    ),
          },
          {
               id: 'default',
               header: copy.columns.default,
               cell: (r) =>
                    r.isDefault ? (
                         <span className="text-sm font-semibold text-saffron-600">
                              {m.menus.default}
                         </span>
                    ) : canEdit ? (
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => makeDefault(r)}
                              className="text-sm font-semibold text-brand-700 hover:underline disabled:opacity-50"
                         >
                              {copy.makeDefault}
                         </button>
                    ) : null,
          },
          ...(canEdit
               ? [
                      {
                           id: 'actions',
                           header: copy.columns.actions,
                           srOnlyHeader: true,
                           align: 'right' as const,
                           className: 'w-24',
                           cell: (r: MenuRow) => (
                                <span className="flex justify-end gap-1">
                                     <button
                                          type="button"
                                          onClick={() => onEdit(r)}
                                          aria-label={`${m.menus.edit} · ${pickText(r.name, locale)}`}
                                          className="flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-ink"
                                     >
                                          <Pencil aria-hidden className="size-3.5" />
                                     </button>
                                     <MenuDeleteButton menu={r} />
                                </span>
                           ),
                      },
                 ]
               : []),
     ]

     return (
          <TokScanList tabs={tabs} search={search}>
               <TokScanTable rows={rows} rowKey={(r) => r.id} columns={columns} empty={empty} />
          </TokScanList>
     )
}
