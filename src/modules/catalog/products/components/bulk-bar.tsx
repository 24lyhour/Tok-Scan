'use client'

import { Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Select } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { plural } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'

import type { MenuCategory } from '../../types'
import { type BulkDishAction, bulkDishes } from '../../menu/dish/bulk-actions'

const quiet =
     'h-9 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60'

/**
 * Products page → the bar over the table once dishes are ticked: Available, Sold out, Move to a
 * category, Delete (asks first). Clears the ticks when done.
 */
export function ProductsBulkBar({
     ids,
     categories,
     onDone,
}: {
     ids: number[]
     categories: MenuCategory[]
     onDone: () => void
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.dishes.bulk
     const common = useTranslations('common').m
     const [pending, startTransition] = useTransition()
     const [category, setCategory] = useState(String(categories[0]?.id ?? ''))

     const run = (action: BulkDishAction, done: string, after?: () => void) =>
          startTransition(async () => {
               const result = await bulkDishes(action)
               after?.()
               if (!result.ok) {
                    toast.error(m.errors[result.error])
                    return
               }
               toast.success(done)
               onDone()
          })
     const updated = plural(locale, ids.length, copy.updated)

     return (
          <div
               role="toolbar"
               aria-label={plural(locale, ids.length, copy.selected)}
               className="flex flex-wrap items-center gap-2 border-b border-line bg-brand-50/60 px-4 py-2.5"
          >
               <span aria-live="polite" className="text-sm font-semibold text-brand-700">
                    {plural(locale, ids.length, copy.selected)}
               </span>
               <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                    <button
                         type="button"
                         disabled={pending}
                         onClick={() => run({ action: 'available', ids }, updated)}
                         className={quiet}
                    >
                         {copy.available}
                    </button>
                    <button
                         type="button"
                         disabled={pending}
                         onClick={() => run({ action: 'soldOut', ids }, updated)}
                         className={quiet}
                    >
                         {copy.soldOut}
                    </button>
                    <label className="sr-only" htmlFor="bulk-category">
                         {copy.moveTo}
                    </label>
                    <Select
                         id="bulk-category"
                         data-no-persist
                         value={category}
                         onChange={(e) => setCategory(e.currentTarget.value)}
                         className="h-9 rounded-xl border border-line bg-white px-3 text-sm text-ink"
                    >
                         {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                   {pickText(c.name, locale)}
                              </option>
                         ))}
                    </Select>
                    <button
                         type="button"
                         disabled={pending || !category}
                         onClick={() =>
                              run({ action: 'category', ids, category: Number(category) }, updated)
                         }
                         className={quiet}
                    >
                         {copy.move}
                    </button>
                    <TokScanConfirmModal
                         title={plural(locale, ids.length, copy.deleteTitle)}
                         description={copy.deleteBody}
                         trigger={
                              <Button className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-error outline-none hover:bg-paper data-focus-visible:ring-3 data-focus-visible:ring-brand-300">
                                   <Trash2 aria-hidden className="size-4" />
                                   {copy.delete}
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
                                             run(
                                                  { action: 'delete', ids },
                                                  plural(locale, ids.length, copy.deleted),
                                                  close,
                                             )
                                        }
                                        className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                   >
                                        {copy.delete}
                                   </button>
                              </>
                         )}
                    />
                    <button
                         type="button"
                         onClick={onDone}
                         className="h-9 rounded-xl px-3 text-sm text-ink-2 hover:bg-paper"
                    >
                         {copy.clear}
                    </button>
               </div>
          </div>
     )
}
