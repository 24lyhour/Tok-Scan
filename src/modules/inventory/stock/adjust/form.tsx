'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass, Select } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { pickText } from '@/shared/i18n/translated-text'
import { formValues } from '@/shared/lib/validation'

import { STOCK_MOVEMENT_LIMITS } from '../../collections/stock-movements/constants'
import { ADJUST_MODES, type AdjustMode } from '../../logic/stock'
import type { StockItemOption, StockLocationOption } from '../../types/stock'
import { validate } from '../../validation/stock-adjust.errors'
import { STOCK_ADJUST_FIELDS, stockAdjustSchema } from '../../validation/stock-adjust.schema'
import { saveStockAdjustment } from './actions'

/**
 * Adjust stock (Module 17 spec §1.6) — the standard form drawer: where, which item, add / remove /
 * waste / count, how much (in the item's unit) and why. `start`: opened from an item's row.
 */
export function StockAdjustFormModal({
     isOpen,
     onOpenChange,
     items,
     locations,
     start,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     items: StockItemOption[]
     locations: StockLocationOption[]
     start?: { item?: number; location?: number }
}) {
     const { m, locale } = useTranslations('inventoryStock')
     const units = useTranslations('inventoryStockItems').m.units
     const copy = m.adjust
     const [itemId, setItemId] = useState<string>(String(start?.item ?? items[0]?.id ?? ''))
     const [mode, setMode] = useState<AdjustMode>('add')
     const item = items.find((i) => String(i.id) === itemId)
     const unit = item ? units[item.baseUnit] : ''

     return (
          <TokScanFormModal
               title={copy.title}
               draftKey="stock-adjust"
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveStockAdjustment}
               validate={(data) => validate(stockAdjustSchema, formValues(data))}
               fields={STOCK_ADJUST_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                   id={form.id('location')}
                                   label={copy.location}
                                   error={form.error('location')}
                                   required
                              >
                                   <Select
                                        {...form.fieldProps('location')}
                                        defaultValue={String(
                                             start?.location ?? locations[0]?.id ?? '',
                                        )}
                                   >
                                        {locations.map((l) => (
                                             <option key={l.id} value={l.id}>
                                                  {l.name}
                                             </option>
                                        ))}
                                   </Select>
                              </Field>
                              <Field
                                   id={form.id('item')}
                                   label={copy.item}
                                   error={form.error('item')}
                                   required
                              >
                                   <Select
                                        {...form.fieldProps('item')}
                                        value={itemId}
                                        onChange={(e) => setItemId(e.target.value)}
                                   >
                                        {items.map((i) => (
                                             <option key={i.id} value={i.id}>
                                                  {pickText(i.name, locale)} ({units[i.baseUnit]})
                                             </option>
                                        ))}
                                   </Select>
                              </Field>
                         </div>
                         <Field
                              id={form.id('mode')}
                              label={copy.mode}
                              error={form.error('mode')}
                              required
                         >
                              <Select
                                   {...form.fieldProps('mode')}
                                   value={mode}
                                   onChange={(e) => setMode(e.target.value as AdjustMode)}
                              >
                                   {ADJUST_MODES.map((md) => (
                                        <option key={md} value={md}>
                                             {copy.modes[md]}
                                        </option>
                                   ))}
                              </Select>
                              <p className="mt-1.5 text-xs text-ink-3">{copy.modeHints[mode]}</p>
                         </Field>
                         <Field
                              id={form.id('quantity')}
                              label={(mode === 'count' ? copy.counted : copy.quantity).replace(
                                   '{unit}',
                                   unit,
                              )}
                              error={form.error('quantity')}
                              required
                         >
                              <input
                                   {...form.fieldProps('quantity')}
                                   inputMode="decimal"
                                   required
                                   onChange={() => form.clearError('quantity')}
                                   className={inputClass}
                              />
                         </Field>
                         <Field
                              id={form.id('reason')}
                              label={copy.reason}
                              error={form.error('reason')}
                              required
                         >
                              <input
                                   {...form.fieldProps('reason')}
                                   required
                                   maxLength={STOCK_MOVEMENT_LIMITS.reason}
                                   placeholder={copy.reasonPlaceholders[mode]}
                                   onChange={() => form.clearError('reason')}
                                   className={inputClass}
                              />
                         </Field>
                    </div>
               )}
          </TokScanFormModal>
     )
}
