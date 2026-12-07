'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { inputClass } from '@/shared/components/form'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import type { DishBranchPrice, MenuBranch } from '../../types'

type Row = { outlet: number; price: string; soldOut: boolean }

/**
 * Edit dish → Prices per branch (decided 2026-12-07): each branch's price (empty = the menu price)
 * and "Sold out here". Shown with 2 or more branches; posts every branch as ONE hidden JSON field.
 */
export function BranchPricesEditor({
     name,
     branches,
     initial,
     menuPrice,
     error,
     onChange,
}: {
     name: string
     branches: MenuBranch[]
     initial: DishBranchPrice[]
     /** The price typed above, shown as each empty branch price's hint */
     menuPrice: number | null
     error?: string
     onChange?: () => void
}) {
     const copy = useTranslations('catalog').m.dishForm.branches
     const [rows, setRows] = useState<Row[]>(() =>
          branches.map((b) => {
               const saved = initial.find((x) => x.outlet === b.id)
               return {
                    outlet: b.id,
                    price: saved?.price != null ? saved.price.toFixed(2) : '',
                    soldOut: saved?.soldOut ?? false,
               }
          }),
     )
     const change = (outlet: number, patch: Partial<Row>) => {
          setRows((all) => all.map((r) => (r.outlet === outlet ? { ...r, ...patch } : r)))
          onChange?.()
     }
     const placeholder =
          menuPrice !== null ? interpolate(copy.menuPrice, { price: formatMoney(menuPrice) }) : ''

     return (
          <fieldset className="space-y-3 rounded-2xl border border-line p-4">
               <legend className="px-1 text-sm font-semibold text-ink">{copy.title}</legend>
               <p className="text-xs text-ink-3">{copy.hint}</p>
               <input type="hidden" name={name} value={JSON.stringify(rows)} />
               <ul className="divide-y divide-line">
                    {branches.map((b) => {
                         const row = rows.find((r) => r.outlet === b.id)!
                         const priceId = `branch-price-${b.id}`
                         return (
                              <li key={b.id} className="flex flex-wrap items-center gap-3 py-2.5">
                                   <span className="min-w-0 flex-1 text-sm font-medium text-ink">
                                        {b.name}
                                   </span>
                                   <label htmlFor={priceId} className="sr-only">
                                        {interpolate(copy.priceFor, { branch: b.name })}
                                   </label>
                                   <input
                                        id={priceId}
                                        inputMode="decimal"
                                        autoComplete="off"
                                        placeholder={placeholder}
                                        value={row.price}
                                        onChange={(e) => change(b.id, { price: e.target.value })}
                                        className={cn(inputClass, 'tabular h-10 w-36')}
                                   />
                                   <label className="inline-flex items-center gap-2 text-sm text-ink-2">
                                        <input
                                             type="checkbox"
                                             checked={row.soldOut}
                                             onChange={(e) =>
                                                  change(b.id, { soldOut: e.target.checked })
                                             }
                                             className="size-4 accent-brand-700"
                                        />
                                        {copy.soldOut}
                                   </label>
                              </li>
                         )
                    })}
               </ul>
               {error && (
                    <p role="alert" className="text-sm text-error">
                         {error}
                    </p>
               )}
          </fieldset>
     )
}
