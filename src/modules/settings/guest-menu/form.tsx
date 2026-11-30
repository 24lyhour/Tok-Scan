'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import type { MenuTemplateId } from '@/modules/templates/rules'
import {
     ChoiceChips,
     Field,
     FormAlert,
     inputClass,
     Select,
     SubmitButton,
     Toggle,
     useActionForm,
} from '@/shared/components/form'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import { type Locale, locales } from '@/shared/i18n/locales'
import { formValues } from '@/shared/lib/validation'
import { toast } from '@/shared/components/toast'

import { SettingsSection } from '../components/settings-section'
import { validate } from '../validation/errors'
import {
     GUEST_MENU_FIELDS,
     type GuestMenuField,
     guestMenuSchema,
} from '../validation/guest-menu.schema'
import { saveGuestMenu } from './actions'

export type GuestMenuValues = {
     template: MenuTemplateId
     language: Locale
     showKhr: boolean
}

/** Re-mounts the form with the saved data after a save (keyed by `version`); a toast confirms it. */
export function GuestMenuEditor({
     version,
     values,
     templates,
     exchangeRate,
     canEdit,
}: {
     version: string
     values: GuestMenuValues
     /** Every design with its name in the owner's language; locked = the plan doesn't include it */
     templates: { id: MenuTemplateId; name: string; locked: boolean }[]
     /** This branch's KHR per USD (set in onboarding) — for the example price */
     exchangeRate: number
     canEdit: boolean
}) {
     const common = useTranslations('common').m
     return (
          <div>
               <GuestMenuForm
                    key={version}
                    values={values}
                    templates={templates}
                    exchangeRate={exchangeRate}
                    canEdit={canEdit}
                    onSaved={() => toast.success(common.toast.saved)}
               />
          </div>
     )
}

function GuestMenuForm({
     values,
     templates,
     exchangeRate,
     canEdit,
     onSaved,
}: {
     values: GuestMenuValues
     templates: { id: MenuTemplateId; name: string; locked: boolean }[]
     exchangeRate: number
     canEdit: boolean
     onSaved: () => void
}) {
     const { m } = useTranslations('settings')
     const copy = m.menu
     const form = useActionForm({
          action: saveGuestMenu,
          validate: (data) => validate(guestMenuSchema, formValues(data)),
          fields: GUEST_MENU_FIELDS,
          onSuccess: onSaved,
     })
     const [language, setLanguage] = useState<Locale>(values.language)
     const [showKhr, setShowKhr] = useState(values.showKhr)
     const error = (field: GuestMenuField) => {
          const code = form.errors[field]
          return code ? m.errors[code] : undefined
     }

     return (
          <form {...form.formProps} className="space-y-5">
               <FormAlert
                    message={
                         !form.hasErrors && form.state.formError
                              ? m.errors[form.state.formError]
                              : undefined
                    }
               />
               <fieldset disabled={!canEdit} className="space-y-5">
                    <SettingsSection title={copy.design} note={copy.designHint}>
                         <Field
                              id={form.id('template')}
                              label={copy.designLabel}
                              error={error('template')}
                         >
                              <Select
                                   {...form.fieldProps('template')}
                                   defaultValue={values.template}
                                   onChange={() => form.clearError('template')}
                                   className={inputClass}
                              >
                                   {templates.map((t) => (
                                        <option
                                             key={t.id}
                                             value={t.id}
                                             // The current design stays selectable even if the plan changed
                                             disabled={t.locked && t.id !== values.template}
                                        >
                                             {t.locked
                                                  ? interpolate(copy.lockedOption, { name: t.name })
                                                  : t.name}
                                        </option>
                                   ))}
                              </Select>
                         </Field>
                    </SettingsSection>

                    <SettingsSection title={copy.language} note={copy.languageHint}>
                         <ChoiceChips
                              id={form.id('language')}
                              name="language"
                              label={copy.language}
                              options={locales.map((l) => ({
                                   value: l.code,
                                   label: l.nativeLabel,
                              }))}
                              value={language}
                              onChange={setLanguage}
                              invalid={Boolean(form.errors.language)}
                         />
                    </SettingsSection>

                    <SettingsSection title={copy.prices}>
                         <div className="flex items-start justify-between gap-4">
                              <div>
                                   <p className="text-sm font-medium text-ink">{copy.showKhr}</p>
                                   <p className="text-xs text-ink-3">
                                        {interpolate(copy.showKhrHint, {
                                             example: `${formatMoney(6.5)} · ≈ ${formatMoney(usdToKhr(6.5, exchangeRate), 'KHR')}`,
                                             rate: exchangeRate.toLocaleString('en-US'),
                                        })}
                                   </p>
                              </div>
                              <Toggle
                                   name="showKhr"
                                   checked={showKhr}
                                   onChange={setShowKhr}
                                   label={copy.showKhr}
                              />
                         </div>
                    </SettingsSection>
               </fieldset>

               {canEdit ? (
                    <div className="flex flex-col-reverse items-center gap-3 sm:flex-row sm:justify-end">
                         <div className="w-full sm:w-48">
                              <SubmitButton
                                   pending={form.pending}
                                   disabled={false}
                                   label={m.save}
                                   pendingLabel={m.saving}
                              />
                         </div>
                    </div>
               ) : (
                    <p className="text-sm text-ink-3">{m.readOnly}</p>
               )}
          </form>
     )
}
