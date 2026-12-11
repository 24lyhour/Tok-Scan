'use client'

import { Pencil, Plus, Tags, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { TableCard, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate, plural } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { listHref } from '@/shared/lib/list-query'

import type { StockGroupRow } from '../../types/stock-group'
import { addUsualStockGroups, deleteStockGroup } from '../stock-group/actions'
import { StockGroupFormModal } from '../stock-group/form'

/**
 * The /inventory/groups page: the restaurant's own groups of stock items, with how many items are
 * in each (a link to the Items tab filtered by it). A new restaurant gets the usual ones in one tap.
 * The owner adds, renames and deletes (a group still used by items can't be deleted).
 */
export function StockGroupsWorkspace({
     rows,
     canEdit,
}: {
     rows: StockGroupRow[]
     canEdit: boolean
}) {
     const { m, locale } = useTranslations('inventoryStockGroups')
     const common = useTranslations('common').m
     const [adding, setAdding] = useState(false)
     const [editing, setEditing] = useState<StockGroupRow | null>(null)
     const [pending, startTransition] = useTransition()

     const addUsual = () =>
          startTransition(async () => {
               const result = await addUsualStockGroups()
               if (!result.ok) toast.error(m.errors[result.error])
          })

     const columns: TableColumn<StockGroupRow>[] = [
          {
               id: 'name',
               header: m.columns.name,
               cell: (r) => (
                    <span className="min-w-0">
                         <span className="block font-semibold text-ink">
                              {pickText(r.name, locale)}
                         </span>
                         <span className="block truncate text-xs text-ink-3">
                              {[r.name.en, r.name.km, r.name.zh]
                                   .filter((v) => v && v !== pickText(r.name, locale))
                                   .join(' · ')}
                         </span>
                    </span>
               ),
          },
          {
               id: 'items',
               header: m.columns.items,
               cell: (r) => (
                    <Link
                         href={listHref(APP_ROUTES.stockItems, { tab: String(r.id) })}
                         className="text-brand-700 underline-offset-2 hover:underline"
                    >
                         {plural(locale, r.items, m.list.items)}
                    </Link>
               ),
          },
          {
               id: 'order',
               header: m.columns.order,
               align: 'right',
               className: 'w-24 text-ink-2',
               cell: (r) => r.sortOrder ?? 0,
          },
     ]
     if (canEdit) {
          columns.push({
               id: 'actions',
               header: m.columns.actions,
               srOnlyHeader: true,
               align: 'right',
               className: 'w-24',
               cell: (row) => {
                    const name = pickText(row.name, locale)
                    return (
                         <span className="flex justify-end gap-1">
                              <button
                                   type="button"
                                   aria-label={[m.list.edit, name].join(' · ')}
                                   onClick={() => setEditing(row)}
                                   className="flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-ink"
                              >
                                   <Pencil aria-hidden className="size-4" />
                              </button>
                              <TokScanConfirmModal
                                   title={interpolate(m.list.deleteTitle, { name })}
                                   description={row.items > 0 ? m.errors.inUse : m.list.deleteBody}
                                   trigger={
                                        <Button
                                             aria-label={[m.list.delete, name].join(' · ')}
                                             className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-error data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                                        >
                                             <Trash2 aria-hidden className="size-4" />
                                        </Button>
                                   }
                                   actions={(close) => (
                                        <>
                                             <button
                                                  type="button"
                                                  onClick={close}
                                                  className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                                             >
                                                  {common.actions.cancel}
                                             </button>
                                             {row.items === 0 && (
                                                  <button
                                                       type="button"
                                                       disabled={pending}
                                                       onClick={() =>
                                                            startTransition(async () => {
                                                                 const result =
                                                                      await deleteStockGroup(row.id)
                                                                 if (result.ok)
                                                                      toast.success(m.list.deleted)
                                                                 else
                                                                      toast.error(
                                                                           m.errors[result.error],
                                                                      )
                                                                 close()
                                                            })
                                                       }
                                                       className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                                  >
                                                       {m.list.delete}
                                                  </button>
                                             )}
                                        </>
                                   )}
                              />
                         </span>
                    )
               },
          })
     }

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">{m.intro}</p>
                    {canEdit && (
                         <button
                              type="button"
                              onClick={() => setAdding(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <Plus aria-hidden className="size-4" />
                              {m.list.add}
                         </button>
                    )}
               </div>

               {rows.length === 0 ? (
                    <div className="space-y-3 rounded-2xl border border-dashed border-line bg-white p-8 text-center">
                         <Tags aria-hidden className="mx-auto size-8 text-ink-3" />
                         <p className="text-sm text-ink-2">{m.list.empty}</p>
                         {canEdit && (
                              <button
                                   type="button"
                                   onClick={addUsual}
                                   disabled={pending}
                                   className="inline-flex h-10 items-center rounded-xl border border-brand-700 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-60"
                              >
                                   {m.usual.button}
                              </button>
                         )}
                    </div>
               ) : (
                    <TableCard>
                         <TokScanTable
                              columns={columns}
                              rows={rows}
                              rowKey={(r) => r.id}
                              empty={m.list.empty}
                              caption={m.meta.title}
                              minWidth="32rem"
                         />
                    </TableCard>
               )}

               <StockGroupFormModal isOpen={adding} onOpenChange={setAdding} />
               {editing && (
                    <StockGroupFormModal
                         key={editing.id}
                         group={editing}
                         isOpen
                         onOpenChange={(open) => !open && setEditing(null)}
                    />
               )}
          </div>
     )
}
