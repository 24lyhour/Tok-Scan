'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { type Weekday, WEEKDAYS } from '@/modules/tenancy/rules'
import { ChoiceChips, Field, inputClass, TimeSelect, Toggle } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { formValues } from '@/shared/lib/validation'

import type { MenuScheduleType } from '../../collections/menus/constants'
import { MENU_FIELD_LIMITS } from '../../collections/menus/constants'
import type { MenuCategory, MenuSummary, MenuTable } from '../../types'
import { validate } from '../../validation/errors'
import { MENU_FIELDS, MENU_LIST_FIELDS, menuSchema } from '../../validation/menu.schema'
import { saveMenu } from './actions'

/** Add / edit a menu: names, schedule (all day, or days + from / to), default. Right drawer. */
export function MenuFormModal({
     isOpen,
     onOpenChange,
     menu,
     categories = [],
     tables = [],
     menus = [],
     outletName,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     menu?: MenuSummary
     /** Every category — "Categories in this menu" */
     categories?: MenuCategory[]
     /** This branch's tables — "Tables" that always show this menu */
     tables?: MenuTable[]
     /** The restaurant's menus (to name a table's current menu) */
     menus?: MenuSummary[]
     /** This branch's name, for the tables hint */
     outletName?: string
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.menuForm
     const days = useTranslations('onboarding').m.outlet.days
     const [type, setType] = useState<MenuScheduleType>(menu?.schedule.type ?? 'timed')
     const [chosenDays, setChosenDays] = useState<Weekday[]>(
          menu?.schedule.days.length ? menu.schedule.days : [...WEEKDAYS],
     )
     const [opens, setOpens] = useState(menu?.schedule.opens || '11:00')
     const [closes, setCloses] = useState(menu?.schedule.closes || '14:30')
     const [isDefault, setIsDefault] = useState(menu?.isDefault ?? false)
     // Editing: the categories ticked into this menu. The first menu starts with every category.
     const [chosenCategories, setChosenCategories] = useState<string[]>(
          categories
               .filter((c) => (menu ? c.menus.includes(menu.id) : menus.length === 0))
               .map((c) => String(c.id)),
     )
     const [chosenTables, setChosenTables] = useState<string[]>(
          tables.filter((t) => menu && t.menu === menu.id).map((t) => String(t.id)),
     )
     const menuName = (id: number) => {
          const other = menus.find((x) => x.id === id)
          return other ? pickText(other.name, locale) : ''
     }

     return (
          <TokScanFormModal
               title={menu ? copy.editTitle : copy.addTitle}
               description={copy.subtitle}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveMenu}
               validate={(data) => validate(menuSchema, formValues(data, MENU_LIST_FIELDS))}
               fields={MENU_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-5 pb-2">
                         {menu && <input type="hidden" name="id" value={menu.id} />}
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
                                   maxLength={MENU_FIELD_LIMITS.name}
                                   placeholder={copy.namePlaceholder}
                                   defaultValue={menu?.name.en}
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
                                        maxLength={MENU_FIELD_LIMITS.name}
                                        defaultValue={menu?.name.km ?? ''}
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
                                        maxLength={MENU_FIELD_LIMITS.name}
                                        defaultValue={menu?.name.zh ?? ''}
                                        className={inputClass}
                                   />
                              </Field>
                         </div>

                         <Field
                              id={form.id('schedule')}
                              label={copy.schedule}
                              error={form.error('schedule')}
                         >
                              <ChoiceChips
                                   id={form.id('schedule')}
                                   name="schedule"
                                   label={copy.schedule}
                                   options={[
                                        { value: 'timed', label: copy.timed },
                                        { value: 'allDay', label: copy.allDay },
                                   ]}
                                   value={type}
                                   onChange={setType}
                              />
                         </Field>

                         {type === 'timed' ? (
                              <>
                                   <Field
                                        id={form.id('days')}
                                        label={copy.days}
                                        error={form.error('days')}
                                        required
                                   >
                                        <ChoiceChips
                                             multiple
                                             id={form.id('days')}
                                             name="days"
                                             required
                                             label={copy.days}
                                             options={WEEKDAYS.map((d) => ({
                                                  value: d,
                                                  label: days[d],
                                             }))}
                                             value={chosenDays}
                                             onChange={(next) => {
                                                  setChosenDays(next)
                                                  form.clearError('days')
                                             }}
                                             invalid={Boolean(form.errors.days)}
                                        />
                                   </Field>
                                   <div className="grid grid-cols-2 gap-3">
                                        <Field
                                             id={form.id('opens')}
                                             label={copy.opens}
                                             error={form.error('opens')}
                                             required
                                        >
                                             <TimeSelect
                                                  id={form.id('opens')}
                                                  name="opens"
                                                  label={copy.opens}
                                                  value={opens}
                                                  onChange={setOpens}
                                                  locale={locale}
                                                  required
                                             />
                                        </Field>
                                        <Field
                                             id={form.id('closes')}
                                             label={copy.closes}
                                             error={form.error('closes')}
                                             required
                                        >
                                             <TimeSelect
                                                  id={form.id('closes')}
                                                  name="closes"
                                                  label={copy.closes}
                                                  value={closes}
                                                  onChange={setCloses}
                                                  locale={locale}
                                                  required
                                             />
                                        </Field>
                                   </div>
                                   <p className="-mt-2 text-xs text-ink-3">{copy.overnightHint}</p>
                              </>
                         ) : (
                              <p className="text-sm text-ink-3">{copy.allDayHint}</p>
                         )}

                         {categories.length > 0 && (
                              <Field
                                   id={form.id('categories')}
                                   label={copy.categories}
                                   error={form.error('categories')}
                              >
                                   <input type="hidden" name="assignCategories" value="on" />
                                   <ChoiceChips
                                        multiple
                                        id={form.id('categories')}
                                        name="categories"
                                        label={copy.categories}
                                        options={categories.map((c) => ({
                                             value: String(c.id),
                                             label: pickText(c.name, locale),
                                        }))}
                                        value={chosenCategories}
                                        onChange={(next) => {
                                             setChosenCategories(next)
                                             form.clearError('categories')
                                        }}
                                        invalid={Boolean(form.errors.categories)}
                                   />
                                   <p className="mt-1.5 text-xs text-ink-3">
                                        {copy.categoriesHint}
                                   </p>
                              </Field>
                         )}

                         <Field
                              id={form.id('tables')}
                              label={copy.tables}
                              error={form.error('tables')}
                         >
                              {tables.length > 0 ? (
                                   <>
                                        <input type="hidden" name="assignTables" value="on" />
                                        <ChoiceChips
                                             multiple
                                             id={form.id('tables')}
                                             name="tables"
                                             label={copy.tables}
                                             options={tables.map((t) => ({
                                                  value: String(t.id),
                                                  label:
                                                       t.menu && t.menu !== menu?.id
                                                            ? `${t.label} · ${menuName(t.menu)}`
                                                            : t.label,
                                             }))}
                                             value={chosenTables}
                                             onChange={setChosenTables}
                                        />
                                        <p className="mt-1.5 text-xs text-ink-3">
                                             {interpolate(copy.tablesHint, {
                                                  outlet: outletName ?? '',
                                             })}
                                        </p>
                                   </>
                              ) : (
                                   <p className="text-sm text-ink-3">{copy.noTables}</p>
                              )}
                         </Field>

                         <div className="flex items-start justify-between gap-4 rounded-xl border border-line p-4">
                              <div>
                                   <p className="text-sm font-medium text-ink">{copy.isDefault}</p>
                                   <p className="text-xs text-ink-3">
                                        {menu?.isDefault
                                             ? copy.isDefaultLocked
                                             : copy.isDefaultHint}
                                   </p>
                              </div>
                              {menu?.isDefault ? (
                                   <input type="hidden" name="isDefault" value="on" />
                              ) : (
                                   <Toggle
                                        name="isDefault"
                                        checked={isDefault}
                                        onChange={setIsDefault}
                                        label={copy.isDefault}
                                   />
                              )}
                         </div>
                    </div>
               )}
          </TokScanFormModal>
     )
}
