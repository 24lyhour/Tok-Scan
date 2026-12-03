'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { FormAlert, SubmitButton, Toggle, useActionForm } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import { SettingsSection } from '../components/settings-section'
import { validate } from '../validation/errors'
import { SERVICE_FIELDS, serviceSchema } from '../validation/service.schema'
import { saveService } from './actions'

/** Re-mounts the form with the saved data after a save (keyed by `version`); a toast confirms it. */
export function ServiceEditor({
     version,
     kitchenDisplay,
     branch,
     canEdit,
}: {
     version: string
     kitchenDisplay: boolean
     /** This branch's name: the setting is per branch */
     branch: string
     canEdit: boolean
}) {
     const common = useTranslations('common').m
     return (
          <ServiceForm
               key={version}
               kitchenDisplay={kitchenDisplay}
               branch={branch}
               canEdit={canEdit}
               onSaved={() => toast.success(common.toast.saved)}
          />
     )
}

function ServiceForm({
     kitchenDisplay,
     branch,
     canEdit,
     onSaved,
}: {
     kitchenDisplay: boolean
     branch: string
     canEdit: boolean
     onSaved: () => void
}) {
     const { m } = useTranslations('settings')
     const copy = m.service
     const form = useActionForm({
          action: saveService,
          validate: (data) => validate(serviceSchema, formValues(data)),
          fields: SERVICE_FIELDS,
          onSuccess: onSaved,
     })
     const [kitchen, setKitchen] = useState(kitchenDisplay)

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
                    <SettingsSection
                         title={copy.kitchen}
                         note={interpolate(copy.kitchenNote, { branch })}
                    >
                         <div className="flex items-start justify-between gap-4">
                              <div>
                                   <p className="text-sm font-medium text-ink">
                                        {copy.kitchenLabel}
                                   </p>
                                   <p aria-live="polite" className="text-xs text-ink-3">
                                        {kitchen ? copy.kitchenOn : copy.kitchenOff}
                                   </p>
                              </div>
                              <Toggle
                                   name="kitchenDisplay"
                                   checked={kitchen}
                                   onChange={setKitchen}
                                   label={copy.kitchenLabel}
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
