'use client'

import { ImageIcon, Pencil, Star, Trash2 } from 'lucide-react'
import { useOptimistic, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import {
     TokScanTable,
     type TableColumn,
     type TableSelection,
} from '@/shared/components/tok-scan-table'
import { StatusPill } from '@/shared/components/ui/status-pill'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'
import { toast } from '@/shared/components/toast'

import type { MenuCategory, MenuDish } from '../../types'
import { deleteDish, setDishAvailable } from '../dish/actions'

/** Dishes table (guide p.9): photo + name, category, price, Available switch, status, actions. */
export function DishesTable({
     dishes,
     categories,
     canEdit,
     onEdit,
     selection,
     notHere = null,
}: {
     dishes: MenuDish[]
     categories: MenuCategory[]
     canEdit: boolean
     onEdit: (dish: MenuDish) => void
     /** Tick boxes for bulk actions (Products page) */
     selection?: TableSelection<MenuDish>
     /** Showing every outlet's dishes: flag the ones this outlet doesn't sell */
     notHere?: { outlet: number; name: string } | null
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.dishes
     const categoryName = new Map(categories.map((c) => [c.id, pickText(c.name, locale)]))

     const columns: TableColumn<MenuDish>[] = [
          {
               id: 'dish',
               header: copy.columns.dish,
               cell: (d) => (
                    <div className="flex items-center gap-3">
                         <span className="flex aspect-4/3 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-paper text-ink-3">
                              {d.photo ? (
                                   // eslint-disable-next-line @next/next/no-img-element -- stored photo (local or blob storage)
                                   <img
                                        src={d.photo.url}
                                        alt=""
                                        className="size-full object-cover"
                                   />
                              ) : (
                                   <ImageIcon aria-hidden className="size-4" />
                              )}
                         </span>
                         <span className="min-w-0">
                              <span className="flex items-center gap-1.5 font-semibold text-ink">
                                   <span className="truncate">{pickText(d.name, locale)}</span>
                                   {d.badge !== 'none' && (
                                        <span className="inline-flex items-center gap-0.5 rounded-full bg-saffron-50 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-saffron-600">
                                             <Star aria-hidden className="size-3" />
                                             {m.dishForm.badges[d.badge]}
                                        </span>
                                   )}
                                   {notHere && !(d.outlets ?? []).includes(notHere.outlet) && (
                                        <span className="shrink-0 rounded-full bg-paper px-1.5 py-0.5 text-[0.6875rem] font-semibold text-ink-3">
                                             {interpolate(m.outletScope.notAt, {
                                                  outlet: notHere.name,
                                             })}
                                        </span>
                                   )}
                              </span>
                              {d.description?.en && (
                                   <span className="block truncate text-xs text-ink-3">
                                        {pickText(d.description, locale)}
                                   </span>
                              )}
                         </span>
                    </div>
               ),
          },
          {
               id: 'category',
               header: copy.columns.category,
               cell: (d) => categoryName.get(d.category) ?? '—',
               className: 'text-ink-2',
          },
          {
               id: 'price',
               header: copy.columns.price,
               align: 'right',
               className: 'tabular font-semibold whitespace-nowrap',
               cell: (d) => (
                    <>
                         {formatMoney(d.price)}
                         {/* A branch sells it at another price or has it sold out (2026-12-07) */}
                         {d.branches?.length ? (
                              <span className="block text-[0.6875rem] font-medium text-brand-700">
                                   {copy.branchPrices}
                              </span>
                         ) : null}
                    </>
               ),
          },
          {
               id: 'available',
               header: copy.columns.available,
               align: 'center',
               cell: (d) => (
                    <AvailableSwitch
                         dish={d}
                         disabled={!canEdit}
                         label={interpolate(copy.availableLabel, {
                              name: pickText(d.name, locale),
                         })}
                    />
               ),
          },
          {
               id: 'status',
               header: copy.columns.status,
               cell: (d) =>
                    d.status === 'draft' ? (
                         <StatusPill tone="neutral">{copy.status.draft}</StatusPill>
                    ) : d.available ? (
                         <StatusPill tone="success">{copy.status.active}</StatusPill>
                    ) : (
                         <StatusPill tone="warning">{copy.status.soldOut}</StatusPill>
                    ),
          },
     ]
     if (canEdit) {
          columns.push({
               id: 'actions',
               header: copy.columns.actions,
               srOnlyHeader: true,
               align: 'right',
               className: 'w-24',
               cell: (d) => <RowActions dish={d} onEdit={onEdit} />,
          })
     }

     return (
          <TokScanTable
               rows={dishes}
               rowKey={(d) => d.id}
               columns={columns}
               empty={copy.empty}
               caption={m.meta.title}
               selection={selection}
          />
     )
}

/** On = orderable, off = Sold out — saves at once, shows the new state immediately. */
function AvailableSwitch({
     dish,
     disabled,
     label,
}: {
     dish: MenuDish
     disabled: boolean
     label: string
}) {
     const errors = useTranslations('catalog').m.errors
     const [on, setOn] = useOptimistic(dish.available)
     const [pending, startTransition] = useTransition()
     return (
          <button
               type="button"
               role="switch"
               aria-checked={on}
               aria-label={label}
               disabled={disabled || pending}
               onClick={() =>
                    startTransition(async () => {
                         setOn(!on)
                         const result = await setDishAvailable({ id: dish.id, available: !on })
                         if (!result.ok) toast.error(errors[result.error])
                    })
               }
               className={cn(
                    'relative inline-flex h-6 w-10 items-center rounded-full transition-colors duration-120 outline-none focus-visible:ring-3 focus-visible:ring-brand-300 disabled:cursor-not-allowed disabled:opacity-60',
                    on ? 'bg-brand-700' : 'bg-line',
               )}
          >
               <span
                    aria-hidden
                    className={cn(
                         'inline-block size-5 rounded-full bg-white shadow transition-transform duration-120',
                         on ? 'translate-x-4.5' : 'translate-x-0.5',
                    )}
               />
          </button>
     )
}

function RowActions({ dish, onEdit }: { dish: MenuDish; onEdit: (dish: MenuDish) => void }) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.dishes
     const common = useTranslations('common').m
     const [pending, startTransition] = useTransition()
     const name = pickText(dish.name, locale)
     return (
          <div className="flex justify-end gap-1">
               <button
                    type="button"
                    onClick={() => onEdit(dish)}
                    aria-label={interpolate(copy.edit, { name })}
                    title={interpolate(copy.edit, { name })}
                    className="flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-ink"
               >
                    <Pencil aria-hidden className="size-4" />
               </button>
               <TokScanConfirmModal
                    title={interpolate(copy.deleteTitle, { name })}
                    description={copy.deleteBody}
                    trigger={
                         <Button
                              aria-label={`${copy.delete} · ${name}`}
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
                              <button
                                   type="button"
                                   disabled={pending}
                                   onClick={() =>
                                        startTransition(async () => {
                                             const result = await deleteDish(dish.id)
                                             if (result.ok) toast.success(common.toast.deleted)
                                             else toast.error(m.errors[result.error])
                                             close()
                                        })
                                   }
                                   className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                              >
                                   {copy.delete}
                              </button>
                         </>
                    )}
               />
          </div>
     )
}
