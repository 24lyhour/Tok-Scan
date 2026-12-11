'use client'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass, Select, SwitchRow } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import {
     STOCK_LOCATION_KINDS,
     STOCK_LOCATION_LIMITS,
} from '../../collections/stock-locations/constants'
import type { StockLocationRow } from '../../types/stock-location'
import { validate } from '../../validation/stock-location.errors'
import { STOCK_LOCATION_FIELDS, stockLocationSchema } from '../../validation/stock-location.schema'
import { saveStockLocation } from './actions'

/** Add a stock location to this branch (no `location`) or edit one — the standard form drawer. */
export function StockLocationFormModal({
     isOpen,
     onOpenChange,
     location,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     location?: StockLocationRow
}) {
     const { m } = useTranslations('inventoryStockLocations')
     const copy = m.form

     return (
          <TokScanFormModal
               title={location ? copy.editTitle : copy.addTitle}
               draftKey={location ? `stock-location-${location.id}` : 'stock-location-new'}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveStockLocation}
               validate={(data) => validate(stockLocationSchema, formValues(data))}
               fields={STOCK_LOCATION_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         {location && <input type="hidden" name="id" value={location.id} />}
                         <Field
                              id={form.id('name')}
                              label={copy.name}
                              error={form.error('name')}
                              required
                         >
                              <input
                                   {...form.fieldProps('name')}
                                   required
                                   autoFocus
                                   maxLength={STOCK_LOCATION_LIMITS.name}
                                   placeholder={copy.namePlaceholder}
                                   defaultValue={location?.name}
                                   onChange={() => form.clearError('name')}
                                   className={inputClass}
                              />
                         </Field>
                         <Field
                              id={form.id('kind')}
                              label={copy.kind}
                              error={form.error('kind')}
                              required
                         >
                              <Select
                                   {...form.fieldProps('kind')}
                                   defaultValue={location?.kind ?? 'store'}
                              >
                                   {STOCK_LOCATION_KINDS.map((k) => (
                                        <option key={k} value={k}>
                                             {m.kinds[k]}
                                        </option>
                                   ))}
                              </Select>
                         </Field>
                         <div className="rounded-xl border border-line p-4">
                              <SwitchRow
                                   name="salesDefault"
                                   label={copy.salesDefault}
                                   hint={copy.salesDefaultHint}
                                   initial={location?.salesDefault ?? false}
                              />
                         </div>
                    </div>
               )}
          </TokScanFormModal>
     )
}
