'use client'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import { CATEGORY_LIMITS } from '../../collections/categories/constants'
import type { MenuCategory } from '../../types'
import { CATEGORY_FIELDS, categorySchema } from '../../validation/category.schema'
import { validate } from '../../validation/errors'
import { saveCategory } from './actions'

/** Add a category (no `category`) or rename one — a small modal. */
export function CategoryFormModal({
     isOpen,
     onOpenChange,
     category,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     category?: MenuCategory
}) {
     const { m } = useTranslations('catalog')
     const copy = m.categoryForm

     return (
          <TokScanFormModal
               layout="modal"
               size="sm"
               title={category ? copy.editTitle : copy.addTitle}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveCategory}
               validate={(data) => validate(categorySchema, formValues(data))}
               fields={CATEGORY_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         {category && <input type="hidden" name="id" value={category.id} />}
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
                                   maxLength={CATEGORY_LIMITS.name}
                                   placeholder={copy.namePlaceholder}
                                   defaultValue={category?.name.en}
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
                                        maxLength={CATEGORY_LIMITS.name}
                                        defaultValue={category?.name.km ?? ''}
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
                                        maxLength={CATEGORY_LIMITS.name}
                                        defaultValue={category?.name.zh ?? ''}
                                        className={inputClass}
                                   />
                              </Field>
                         </div>
                         <p className="text-xs text-ink-3">{copy.translationsHint}</p>
                    </div>
               )}
          </TokScanFormModal>
     )
}
