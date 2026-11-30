'use client'


import { useTranslations } from '@/i18n/client'
import {
     ORGANIZATION_LIMITS,
     type OrganizationProfile,
     SOCIAL_NETWORK_NAMES,
     SOCIAL_NETWORKS,
} from '@/modules/tenancy/rules'
import {
     Field,
     FormAlert,
     ImageInput,
     inputClass,
     SubmitButton,
     useActionForm,
} from '@/shared/components/form'
import { formValues } from '@/shared/lib/validation'
import { cn } from '@/shared/lib/utils'
import { toast } from '@/shared/components/toast'

import { SettingsSection } from '../components/settings-section'
import { validate } from '../validation/errors'
import {
     PROFILE_IMAGE_TYPES,
     RESTAURANT_PROFILE_FIELDS,
     type RestaurantProfileField,
     restaurantProfileSchema,
} from '../validation/restaurant-profile.schema'
import { saveRestaurantProfile } from './actions'

/**
 * Re-mounts the form with the saved data after a save (keyed by the organization's `updatedAt`,
 * so picked files and old values never linger); a "Changes saved" toast confirms it.
 */
export function RestaurantProfileEditor({
     version,
     values,
     canEdit,
}: {
     version: string
     values: OrganizationProfile
     canEdit: boolean
}) {
     const common = useTranslations('common').m
     return (
          <div>
               <RestaurantProfileForm
                    key={version}
                    values={values}
                    canEdit={canEdit}
                    onSaved={() => toast.success(common.toast.saved)}
               />
          </div>
     )
}

function RestaurantProfileForm({
     values,
     canEdit,
     onSaved,
}: {
     values: OrganizationProfile
     canEdit: boolean
     onSaved: () => void
}) {
     const { m } = useTranslations('settings')
     const copy = m.profile
     const form = useActionForm({
          action: saveRestaurantProfile,
          validate: (data) => validate(restaurantProfileSchema, formValues(data)),
          fields: RESTAURANT_PROFILE_FIELDS,
          onSuccess: onSaved,
     })
     const error = (field: RestaurantProfileField) => {
          const code = form.errors[field]
          return code ? m.errors[code] : undefined
     }
     const imageLabels = { choose: copy.choose, replace: copy.replace, remove: copy.remove }
     const description = (field: 'descriptionEn' | 'descriptionKm' | 'descriptionZh') => {
          const lang = field === 'descriptionKm' ? 'km' : field === 'descriptionZh' ? 'zh' : 'en'
          return (
               <Field id={form.id(field)} label={copy[field]} error={error(field)}>
                    <textarea
                         {...form.fieldProps(field)}
                         lang={lang}
                         rows={2}
                         maxLength={ORGANIZATION_LIMITS.description}
                         placeholder={lang === 'en' ? copy.descriptionPlaceholder : undefined}
                         defaultValue={values.description?.[lang] ?? ''}
                         onChange={() => form.clearError(field)}
                         className={cn(inputClass, 'h-auto py-2.5')}
                    />
               </Field>
          )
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
                    <SettingsSection title={copy.brand}>
                         <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
                              <ImageInput
                                   id={form.id('logo')}
                                   inputProps={form.fieldProps('logo', { hint: true })}
                                   label={copy.logo}
                                   hint={copy.logoHint}
                                   currentUrl={values.logoUrl}
                                   removeName="removeLogo"
                                   libraryName="logoId"
                                   accept={PROFILE_IMAGE_TYPES.join(',')}
                                   aspect="square"
                                   error={error('logo')}
                                   onPick={() => form.clearError('logo')}
                                   labels={imageLabels}
                              />
                              <ImageInput
                                   id={form.id('cover')}
                                   inputProps={form.fieldProps('cover', { hint: true })}
                                   label={copy.cover}
                                   hint={copy.coverHint}
                                   currentUrl={values.coverUrl}
                                   removeName="removeCover"
                                   libraryName="coverId"
                                   accept={PROFILE_IMAGE_TYPES.join(',')}
                                   aspect="wide"
                                   error={error('cover')}
                                   onPick={() => form.clearError('cover')}
                                   labels={imageLabels}
                              />
                         </div>
                    </SettingsSection>

                    <SettingsSection title={copy.about}>
                         {description('descriptionEn')}
                         <div className="grid gap-4 sm:grid-cols-2">
                              {description('descriptionKm')}
                              {description('descriptionZh')}
                         </div>
                    </SettingsSection>

                    <SettingsSection title={copy.social} note={copy.socialHint}>
                         <div className="grid gap-4 sm:grid-cols-2">
                              {SOCIAL_NETWORKS.map((n) => (
                                   <Field
                                        key={n}
                                        id={form.id(n)}
                                        label={SOCIAL_NETWORK_NAMES[n]}
                                        error={error(n)}
                                   >
                                        <input
                                             {...form.fieldProps(n)}
                                             maxLength={ORGANIZATION_LIMITS.social}
                                             defaultValue={values.social[n]}
                                             placeholder={copy.socialPlaceholder[n]}
                                             onChange={() => form.clearError(n)}
                                             autoCapitalize="none"
                                             spellCheck={false}
                                             className={inputClass}
                                        />
                                   </Field>
                              ))}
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
