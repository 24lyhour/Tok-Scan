'use client'

import { Plus, Trash2 } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { inputClass, Select } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'
import { formValues } from '@/shared/lib/validation'

import { RECIPE_LIMITS } from '../../collections/recipes/constants'
import { recipeCost, recipeMargin } from '../../logic/stock'
import type { RecipeItemOption, RecipeRow } from '../../types/recipe'
import { validate } from '../../validation/recipe.errors'
import { RECIPE_FIELDS, RECIPE_LIST_FIELDS, recipeSchema } from '../../validation/recipe.schema'
import { saveRecipe } from './actions'

type Line = { item: string; quantity: string }

/**
 * A dish's recipe (Module 17 spec §3.8) — the standard form drawer: one line per stock item, its
 * quantity in the item's unit, and the dish's cost and margin as the lines are typed. The lines are
 * kept on this device until Save or Cancel (house rule: forms persistent).
 */
export function RecipeFormModal({
     row,
     items,
     onClose,
}: {
     row: RecipeRow
     items: RecipeItemOption[]
     onClose: () => void
}) {
     const { m, locale } = useTranslations('inventoryRecipes')
     const units = useTranslations('inventoryStockItems').m.units
     const copy = m.form
     const start: Line[] = row.lines.length
          ? row.lines.map((l) => ({ item: String(l.item), quantity: String(l.quantity) }))
          : [{ item: '', quantity: '' }]
     const [lines, setLines, clearLines] = usePersistedState<Line[]>(
          `tok-scan:recipe:${row.product.id}`,
          start,
     )
     const byId = new Map(items.map((i) => [String(i.id), i]))
     const used = new Set(lines.map((l) => l.item))
     const update = (i: number, patch: Partial<Line>) =>
          setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)))
     const cost = recipeCost(
          lines.flatMap((l) => {
               const item = byId.get(l.item)
               const q = Number(l.quantity.replace(/,/g, ''))
               return item && q > 0 ? [{ quantity: q, averageCost: item.averageCost }] : []
          }),
     )
     const margin = recipeMargin(row.product.price, cost)
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const close = () => {
          clearLines()
          onClose()
     }

     return (
          <TokScanFormModal
               title={interpolate(copy.title, { dish: pickText(row.product.name, locale) })}
               draftKey={`recipe-${row.product.id}`}
               isOpen
               onOpenChange={(open) => !open && close()}
               onSuccess={clearLines}
               action={saveRecipe}
               validate={(data) => validate(recipeSchema, formValues(data, RECIPE_LIST_FIELDS))}
               fields={RECIPE_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         <input type="hidden" name="product" value={row.product.id} />
                         <p className="text-sm text-ink-2">{copy.intro}</p>
                         <fieldset
                              aria-describedby={form.error('lines') ? form.id('lines') : undefined}
                         >
                              <legend className="mb-2 text-sm font-semibold text-ink">
                                   {copy.lines}
                              </legend>
                              <ul className="space-y-2">
                                   {lines.map((line, i) => {
                                        const item = byId.get(line.item)
                                        return (
                                             <li key={i} className="flex items-center gap-2">
                                                  <span className="min-w-0 flex-1">
                                                       <Select
                                                            name="lineItem"
                                                            // Kept by `lines` (usePersistedState), not the form's draft
                                                            data-no-persist
                                                            aria-label={interpolate(copy.itemN, {
                                                                 n: i + 1,
                                                            })}
                                                            value={line.item}
                                                            onChange={(e) => {
                                                                 update(i, { item: e.target.value })
                                                                 form.clearError('lines')
                                                            }}
                                                       >
                                                            <option value="">
                                                                 {copy.pickItem}
                                                            </option>
                                                            {items
                                                                 .filter(
                                                                      (o) =>
                                                                           String(o.id) ===
                                                                                line.item ||
                                                                           (!o.archived &&
                                                                                !used.has(
                                                                                     String(o.id),
                                                                                )),
                                                                 )
                                                                 .map((o) => (
                                                                      <option
                                                                           key={o.id}
                                                                           value={o.id}
                                                                      >
                                                                           {pickText(
                                                                                o.name,
                                                                                locale,
                                                                           )}
                                                                      </option>
                                                                 ))}
                                                       </Select>
                                                  </span>
                                                  <span className="relative w-36 shrink-0">
                                                       <input
                                                            name="lineQuantity"
                                                            data-no-persist
                                                            aria-label={interpolate(
                                                                 copy.quantityN,
                                                                 {
                                                                      n: i + 1,
                                                                 },
                                                            )}
                                                            inputMode="decimal"
                                                            value={line.quantity}
                                                            onChange={(e) => {
                                                                 update(i, {
                                                                      quantity: e.target.value,
                                                                 })
                                                                 form.clearError('lines')
                                                            }}
                                                            className={cn(inputClass, 'pr-14')}
                                                       />
                                                       <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-ink-3">
                                                            {item ? units[item.baseUnit] : ''}
                                                       </span>
                                                  </span>
                                                  <button
                                                       type="button"
                                                       aria-label={interpolate(copy.removeN, {
                                                            n: i + 1,
                                                       })}
                                                       onClick={() =>
                                                            setLines((all) =>
                                                                 all.filter((_, j) => j !== i),
                                                            )
                                                       }
                                                       className="flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-error"
                                                  >
                                                       <Trash2 aria-hidden className="size-4" />
                                                  </button>
                                             </li>
                                        )
                                   })}
                              </ul>
                              {form.error('lines') && (
                                   <p
                                        id={form.id('lines')}
                                        role="alert"
                                        className="mt-2 text-sm text-error"
                                   >
                                        {form.error('lines')}
                                   </p>
                              )}
                              {lines.length < RECIPE_LIMITS.lines && (
                                   <button
                                        type="button"
                                        onClick={() =>
                                             setLines((all) => [...all, { item: '', quantity: '' }])
                                        }
                                        className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-paper"
                                   >
                                        <Plus aria-hidden className="size-4" />
                                        {copy.addLine}
                                   </button>
                              )}
                         </fieldset>

                         <dl className="tabular grid grid-cols-3 gap-2 rounded-2xl bg-paper p-4 text-sm">
                              <div>
                                   <dt className="text-xs text-ink-3">{copy.price}</dt>
                                   <dd className="font-semibold text-ink">
                                        {money(row.product.price)}
                                   </dd>
                              </div>
                              <div>
                                   <dt className="text-xs text-ink-3">{copy.cost}</dt>
                                   <dd className="font-semibold text-ink">{money(cost)}</dd>
                              </div>
                              <div>
                                   <dt className="text-xs text-ink-3">{copy.margin}</dt>
                                   <dd
                                        className={cn(
                                             'font-semibold',
                                             margin.amount < 0 ? 'text-error' : 'text-brand-700',
                                        )}
                                   >
                                        {money(margin.amount)}
                                        {margin.percent !== null && ` · ${margin.percent}%`}
                                   </dd>
                              </div>
                         </dl>
                         <p className="text-xs text-ink-3">{copy.costHint}</p>
                    </div>
               )}
          </TokScanFormModal>
     )
}
