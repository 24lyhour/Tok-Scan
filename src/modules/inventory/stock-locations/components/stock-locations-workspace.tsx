'use client'

import { Archive, Pencil, Plus, Warehouse } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { TableCard, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import type { StockLocationRow } from '../../types/stock-location'
import { addUsualStockLocations, archiveStockLocation } from '../stock-location/actions'
import { StockLocationFormModal } from '../stock-location/form'

/**
 * The /inventory/locations page (Module 17 spec §6): this branch's stock locations — Store room,
 * Kitchen, Bar —, which one sold dishes take stock from. A new branch gets the usual two in one tap.
 * The owner adds, edits and archives.
 */
export function StockLocationsWorkspace({
     rows,
     canEdit,
     branch,
}: {
     rows: StockLocationRow[]
     canEdit: boolean
     branch: string
}) {
     const { m } = useTranslations('inventoryStockLocations')
     const common = useTranslations('common').m
     const [adding, setAdding] = useState(false)
     const [editing, setEditing] = useState<StockLocationRow | null>(null)
     const [pending, startTransition] = useTransition()

     const addUsual = () =>
          startTransition(async () => {
               const result = await addUsualStockLocations({
                    store: m.usual.store,
                    kitchen: m.usual.kitchen,
               })
               if (!result.ok) toast.error(m.errors[result.error])
          })

     const columns: TableColumn<StockLocationRow>[] = [
          {
               id: 'name',
               header: m.columns.name,
               cell: (r) => <span className="font-semibold text-ink">{r.name}</span>,
          },
          {
               id: 'kind',
               header: m.columns.kind,
               className: 'text-ink-2',
               cell: (r) => m.kinds[r.kind],
          },
          {
               id: 'sales',
               header: m.columns.sales,
               cell: (r) =>
                    r.salesDefault ? (
                         <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">
                              {m.list.salesDefault}
                         </span>
                    ) : null,
          },
          ...(canEdit
               ? [
                      {
                           id: 'actions',
                           header: m.columns.actions,
                           srOnlyHeader: true,
                           align: 'right' as const,
                           className: 'w-24',
                           cell: (row: StockLocationRow) => (
                                <span className="flex justify-end gap-1">
                                     <button
                                          type="button"
                                          aria-label={[m.list.edit, row.name].join(' · ')}
                                          onClick={() => setEditing(row)}
                                          className="flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-ink"
                                     >
                                          <Pencil aria-hidden className="size-4" />
                                     </button>
                                     <TokScanConfirmModal
                                          title={interpolate(m.list.archiveTitle, {
                                               name: row.name,
                                          })}
                                          description={m.list.archiveBody}
                                          trigger={
                                               <Button
                                                    aria-label={[m.list.archive, row.name].join(
                                                         ' · ',
                                                    )}
                                                    className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-ink data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                                               >
                                                    <Archive aria-hidden className="size-4" />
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
                                                    <button
                                                         type="button"
                                                         disabled={pending}
                                                         onClick={() =>
                                                              startTransition(async () => {
                                                                   const result =
                                                                        await archiveStockLocation(
                                                                             row.id,
                                                                        )
                                                                   if (result.ok)
                                                                        toast.success(
                                                                             m.list.archived,
                                                                        )
                                                                   else
                                                                        toast.error(
                                                                             m.errors[result.error],
                                                                        )
                                                                   close()
                                                              })
                                                         }
                                                         className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                                                    >
                                                         {m.list.archive}
                                                    </button>
                                               </>
                                          )}
                                     />
                                </span>
                           ),
                      },
                 ]
               : []),
     ]

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">
                         {interpolate(m.intro, { branch })}
                    </p>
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
                         <Warehouse aria-hidden className="mx-auto size-8 text-ink-3" />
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

               <StockLocationFormModal isOpen={adding} onOpenChange={setAdding} />
               {editing && (
                    <StockLocationFormModal
                         key={editing.id}
                         location={editing}
                         isOpen
                         onOpenChange={(open) => !open && setEditing(null)}
                    />
               )}
          </div>
     )
}
