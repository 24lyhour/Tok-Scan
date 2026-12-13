'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { ChoiceChips, Field, inputClass, OutletChecks, SwitchRow } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { pickText } from '@/shared/i18n/translated-text'
import { formValues } from '@/shared/lib/validation'

import { CATEGORY_LIMITS } from '../../collections/categories/constants'
import type { MenuCategory, MenuSummary } from '../../types'
import {
     CATEGORY_FIELDS,
     CATEGORY_LIST_FIELDS,
     categorySchema,
} from '../../validation/category.schema'
import { validate } from '../../validation/errors'
import { saveCategory } from './actions'

/** Add a category (no `category`) or rename one — the default form drawer (right). */
export function CategoryFormModal({
     isOpen,
     onOpenChange,
     category,
     menus = [],
     defaultMenu = null,
     outlets = [],
     currentOutlet,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     category?: MenuCategory
     /** The restaurant's menus — a category is in the ticked ones (none = every menu) */
     menus?: MenuSummary[]
     /** A new category starts in the menu being viewed */
     defaultMenu?: number | null
     /** Every outlet of the restaurant (Available in shows with 2 or more) */
     outlets?: { id: number; name: string }[]
     /** The outlet the owner works in: a new category starts there only */
     currentOutlet?: number
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.categoryForm
     // A new category starts in the menu being viewed, or the only menu there is
     const [chosen, setChosen] = useState<string[]>(
          (
               category?.menus ??
               (defaultMenu ? [defaultMenu] : menus.length === 1 && menus[0] ? [menus[0].id] : [])
          ).map(String),
     )

     return (
          <TokScanFormModal
               title={category ? copy.editTitle : copy.addTitle}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveCategory}
               validate={(data) => validate(categorySchema, formValues(data, CATEGORY_LIST_FIELDS))}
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
                         {menus.length > 0 && (
                              <Field
                                   id={form.id('menus')}
                                   label={copy.menus}
                                   error={form.error('menus')}
                                   required
                              >
                                   <ChoiceChips
                                        multiple
                                        id={form.id('menus')}
                                        name="menus"
                                        label={copy.menus}
                                        options={menus.map((menu) => ({
                                             value: String(menu.id),
                                             label: pickText(menu.name, locale),
                                        }))}
                                        value={chosen}
                                        onChange={(next) => {
                                             setChosen(next)
                                             form.clearError('menus')
                                        }}
                                        // With menus, a category must be in at least one
                                        required
                                        invalid={Boolean(form.errors.menus)}
                                   />
                                   <p className="mt-1.5 text-xs text-ink-3">
                                        {chosen.length === 0 ? copy.menusPick : copy.menusHint}
                                   </p>
                              </Field>
                         )}
                         <OutletChecks
                              name="outlets"
                              outlets={outlets}
                              initial={category?.outlets ?? (currentOutlet ? [currentOutlet] : [])}
                              legend={copy.outlets}
                              hint={copy.outletsHint}
                              error={form.error('outlets')}
                              onChange={() => form.clearError('outlets')}
                         />
                         <div className="rounded-xl border border-line p-4">
                              <SwitchRow
                                   name="hidden"
                                   label={copy.hidden}
                                   hint={copy.hiddenHint}
                                   initial={category?.status === 'hidden'}
                              />
                         </div>
                    </div>
               )}
          </TokScanFormModal>
     )
}
