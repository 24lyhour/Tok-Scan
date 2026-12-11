'use client'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import { STOCK_GROUP_LIMITS } from '../../collections/stock-groups/constants'
import type { StockGroupOption } from '../../types/stock-group'
import { validate } from '../../validation/stock-group.errors'
import { STOCK_GROUP_FIELDS, stockGroupSchema } from '../../validation/stock-group.schema'
import { saveStockGroup } from './actions'

/** Add a stock group (no `group`) or rename one — its name in three languages and its order. */
export function StockGroupFormModal({
     isOpen,
     onOpenChange,
     group,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     group?: StockGroupOption
}) {
     const { m } = useTranslations('inventoryStockGroups')
     const copy = m.form

     return (
          <TokScanFormModal
               title={group ? copy.editTitle : copy.addTitle}
               draftKey={group ? `stock-group-${group.id}` : 'stock-group-new'}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveStockGroup}
               validate={(data) => validate(stockGroupSchema, formValues(data))}
               fields={STOCK_GROUP_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         {group && <input type="hidden" name="id" value={group.id} />}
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
                                   maxLength={STOCK_GROUP_LIMITS.name}
                                   placeholder={copy.namePlaceholder}
                                   defaultValue={group?.name.en}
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
                                        maxLength={STOCK_GROUP_LIMITS.name}
                                        defaultValue={group?.name.km ?? ''}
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
                                        maxLength={STOCK_GROUP_LIMITS.name}
                                        defaultValue={group?.name.zh ?? ''}
                                        className={inputClass}
                                   />
                              </Field>
                         </div>
                         <Field
                              id={form.id('sortOrder')}
                              label={copy.sortOrder}
                              error={form.error('sortOrder')}
                         >
                              <input
                                   {...form.fieldProps('sortOrder')}
                                   inputMode="numeric"
                                   defaultValue={group ? String(group.sortOrder ?? 0) : ''}
                                   onChange={() => form.clearError('sortOrder')}
                                   className={inputClass}
                              />
                              <p className="mt-1.5 text-xs text-ink-3">{copy.sortOrderHint}</p>
                         </Field>
                    </div>
               )}
          </TokScanFormModal>
     )
}
