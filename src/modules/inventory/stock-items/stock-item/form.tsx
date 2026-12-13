'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass, OutletChecks, Select } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import Link from 'next/link'

import { APP_ROUTES } from '@/shared/config/app-routes'
import { pickText } from '@/shared/i18n/translated-text'

import type { StockGroupOption } from '../../types/stock-group'
import {
     STOCK_ITEM_LIMITS,
     STOCK_UNITS,
     type StockUnit,
} from '../../collections/stock-items/constants'
import type { StockItemRow } from '../../types/stock-item'
import { validate } from '../../validation/stock-item.errors'
import { STOCK_ITEM_FIELDS, stockItemSchema } from '../../validation/stock-item.schema'
import { saveStockItem } from './actions'

/** Its cost for one buying unit (what the owner pays), from the stored cost per base unit */
const costPerBuyUnit = (item: StockItemRow) =>
     item.averageCost > 0 ? String(Math.round(item.averageCost * item.buyFactor * 100) / 100) : ''

/**
 * Add a stock item (no `item`) or edit one — the standard form drawer (right): its name in three
 * languages, group, the unit it is counted in, how it is bought (a sack of 25 000 g), its starting
 * cost and when it is low (spec §3.1).
 */
export function StockItemFormModal({
     isOpen,
     onOpenChange,
     item,
     groups,
     defaultGroup,
     outlets = [],
     currentOutlet,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     item?: StockItemRow
     /** The restaurant's own groups to choose from */
     groups: StockGroupOption[]
     /** A new item starts in this group (the tab it was added from) */
     defaultGroup?: number | null
     /** Every outlet of the restaurant (Available in shows with 2 or more) */
     outlets?: { id: number; name: string }[]
     /** The outlet the owner works in: a new item is kept there only */
     currentOutlet?: number
}) {
     const { m, locale } = useTranslations('inventoryStockItems')
     const copy = m.form
     const [unit, setUnit] = useState<StockUnit>(item?.baseUnit ?? 'g')
     const [buyUnit, setBuyUnit] = useState(item?.buyUnit ?? '')

     return (
          <TokScanFormModal
               title={item ? copy.editTitle : copy.addTitle}
               draftKey={item ? `stock-item-${item.id}` : 'stock-item-new'}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveStockItem}
               validate={(data) => validate(stockItemSchema, formValues(data))}
               fields={STOCK_ITEM_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         {item && <input type="hidden" name="id" value={item.id} />}
                         <Field
                              id={form.id('nameEn')}
                              label={copy.nameEn}
                              error={form.error('nameEn')}
                              required
                         >
                              <input
                                   {...form.fieldProps('nameEn')}
                                   required
                                   autoFocus
                                   maxLength={STOCK_ITEM_LIMITS.name}
                                   placeholder={copy.namePlaceholder}
                                   defaultValue={item?.name.en}
                                   onChange={() => form.clearError('nameEn')}
                                   className={inputClass}
                              />
                         </Field>
                         <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                   id={form.id('nameKm')}
                                   label={copy.nameKm}
                                   error={form.error('nameKm')}
                              >
                                   <input
                                        {...form.fieldProps('nameKm')}
                                        lang="km"
                                        maxLength={STOCK_ITEM_LIMITS.name}
                                        defaultValue={item?.name.km ?? ''}
                                        className={inputClass}
                                   />
                              </Field>
                              <Field
                                   id={form.id('nameZh')}
                                   label={copy.nameZh}
                                   error={form.error('nameZh')}
                              >
                                   <input
                                        {...form.fieldProps('nameZh')}
                                        lang="zh"
                                        maxLength={STOCK_ITEM_LIMITS.name}
                                        defaultValue={item?.name.zh ?? ''}
                                        className={inputClass}
                                   />
                              </Field>
                         </div>

                         <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                   id={form.id('group')}
                                   label={copy.group}
                                   error={form.error('group')}
                              >
                                   <Select
                                        {...form.fieldProps('group')}
                                        defaultValue={String(
                                             (item ? item.group : defaultGroup) ?? '',
                                        )}
                                   >
                                        <option value="">{copy.noGroup}</option>
                                        {groups.map((g) => (
                                             <option key={g.id} value={g.id}>
                                                  {pickText(g.name, locale)}
                                             </option>
                                        ))}
                                   </Select>
                                   <p className="mt-1.5 text-xs text-ink-3">
                                        <Link
                                             href={APP_ROUTES.stockGroups}
                                             className="text-brand-700 underline-offset-2 hover:underline"
                                        >
                                             {copy.groupHint}
                                        </Link>
                                   </p>
                              </Field>
                              <Field id={form.id('sku')} label={copy.sku} error={form.error('sku')}>
                                   <input
                                        {...form.fieldProps('sku')}
                                        maxLength={STOCK_ITEM_LIMITS.sku}
                                        defaultValue={item?.sku ?? ''}
                                        className={inputClass}
                                   />
                              </Field>
                         </div>

                         <Field
                              id={form.id('baseUnit')}
                              label={copy.baseUnit}
                              error={form.error('baseUnit')}
                              required
                         >
                              <Select
                                   {...form.fieldProps('baseUnit')}
                                   value={unit}
                                   onChange={(e) => setUnit(e.target.value as StockUnit)}
                              >
                                   {STOCK_UNITS.map((u) => (
                                        <option key={u} value={u}>
                                             {m.units[u]}
                                        </option>
                                   ))}
                              </Select>
                              <p className="mt-1.5 text-xs text-ink-3">{copy.baseUnitHint}</p>
                         </Field>

                         <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                   id={form.id('buyUnit')}
                                   label={copy.buyUnit}
                                   error={form.error('buyUnit')}
                              >
                                   <input
                                        {...form.fieldProps('buyUnit')}
                                        maxLength={STOCK_ITEM_LIMITS.buyUnit}
                                        placeholder={copy.buyUnitPlaceholder}
                                        value={buyUnit}
                                        onChange={(e) => setBuyUnit(e.target.value)}
                                        className={inputClass}
                                   />
                              </Field>
                              {buyUnit.trim() !== '' && (
                                   <Field
                                        id={form.id('buyFactor')}
                                        label={copy.buyFactor.replace('{unit}', m.units[unit])}
                                        error={form.error('buyFactor')}
                                        required
                                   >
                                        <input
                                             {...form.fieldProps('buyFactor')}
                                             inputMode="decimal"
                                             required
                                             defaultValue={
                                                  item?.buyUnit ? String(item.buyFactor) : ''
                                             }
                                             onChange={() => form.clearError('buyFactor')}
                                             className={inputClass}
                                        />
                                   </Field>
                              )}
                         </div>

                         <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                   id={form.id('cost')}
                                   label={
                                        buyUnit.trim()
                                             ? copy.costPer.replace('{unit}', buyUnit.trim())
                                             : copy.costPer.replace('{unit}', m.units[unit])
                                   }
                                   error={form.error('cost')}
                              >
                                   <input
                                        {...form.fieldProps('cost')}
                                        inputMode="decimal"
                                        // Empty keeps the current cost (goods received keep it up to date)
                                        placeholder={(item && costPerBuyUnit(item)) || '0.00'}
                                        onChange={() => form.clearError('cost')}
                                        className={inputClass}
                                   />
                              </Field>
                              <Field
                                   id={form.id('minLevel')}
                                   label={copy.minLevel.replace('{unit}', m.units[unit])}
                                   error={form.error('minLevel')}
                              >
                                   <input
                                        {...form.fieldProps('minLevel')}
                                        inputMode="decimal"
                                        defaultValue={item?.minLevel ?? ''}
                                        onChange={() => form.clearError('minLevel')}
                                        className={inputClass}
                                   />
                              </Field>
                         </div>
                         <p className="text-xs text-ink-3">{copy.costHint}</p>
                         <OutletChecks
                              name="outlets"
                              outlets={outlets}
                              initial={item?.outlets ?? (currentOutlet ? [currentOutlet] : [])}
                              legend={copy.outlets}
                              hint={copy.outletsHint}
                              error={form.error('outlets')}
                              onChange={() => form.clearError('outlets')}
                         />
                    </div>
               )}
          </TokScanFormModal>
     )
}
