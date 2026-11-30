'use client'

import { type ReactNode, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { OUTLET_LIMITS, type Weekday, WEEKDAYS } from '@/modules/tenancy/rules'
import { ChoiceChips, Field, inputClass, TimeSelect, Toggle } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { interpolate } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import type { RestaurantProfile } from '../../server/profile'
import { validate } from '../../validation/errors'
import { PROFILE_FIELDS, PROFILE_LIST_FIELDS, profileSchema } from '../../validation/profile.schema'
import { saveProfile } from './actions'

/** Edit this branch's info on the guest menu — the shared form drawer (right, persistent). */
export function ProfileFormModal({
     isOpen,
     onOpenChange,
     profile,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     profile: RestaurantProfile
}) {
     const { m, locale } = useTranslations('templates')
     const copy = m.profile
     // Opening-hours labels are shared with onboarding (same rules, same words)
     const hoursText = useTranslations('onboarding').m.outlet
     const [days, setDays] = useState<Weekday[]>(
          profile.hours.days.length ? profile.hours.days : [...WEEKDAYS],
     )
     const [opens, setOpens] = useState(profile.hours.opens || '10:00')
     const [closes, setCloses] = useState(profile.hours.closes || '22:00')
     const [wifiShow, setWifiShow] = useState(profile.wifi.showOnMenu)

     return (
          <TokScanFormModal
               size="lg"
               persistent
               title={copy.edit}
               description={copy.subtitle}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveProfile}
               validate={(data) => validate(profileSchema, formValues(data, PROFILE_LIST_FIELDS))}
               fields={PROFILE_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => {
                    const text = (
                         field: (typeof PROFILE_FIELDS)[number],
                         max: number,
                         value: string,
                         extra: object = {},
                    ) => (
                         <input
                              {...form.fieldProps(field)}
                              maxLength={max}
                              defaultValue={value}
                              onChange={() => form.clearError(field)}
                              className={inputClass}
                              {...extra}
                         />
                    )
                    return (
                         <div className="space-y-6 pb-4">
                              <Section
                                   title={copy.contact}
                                   note={interpolate(copy.branchNote, {
                                        outlet: profile.outletName,
                                   })}
                              >
                                   <div className="grid gap-4 sm:grid-cols-2">
                                        <Field
                                             id={form.id('phone')}
                                             label={copy.phone}
                                             error={form.error('phone')}
                                        >
                                             {text('phone', 20, profile.phone, {
                                                  inputMode: 'tel',
                                                  autoComplete: 'tel',
                                                  placeholder: copy.phonePlaceholder,
                                             })}
                                        </Field>
                                        <Field
                                             id={form.id('address')}
                                             label={copy.address}
                                             error={form.error('address')}
                                        >
                                             {text(
                                                  'address',
                                                  OUTLET_LIMITS.address,
                                                  profile.address,
                                                  { placeholder: copy.addressPlaceholder },
                                             )}
                                        </Field>
                                   </div>
                                   <Field
                                        id={form.id('days')}
                                        label={hoursText.hours}
                                        error={form.error('days')}
                                        required
                                   >
                                        <ChoiceChips
                                             multiple
                                             id={form.id('days')}
                                             name="days"
                                             required
                                             label={hoursText.hours}
                                             options={WEEKDAYS.map((d) => ({
                                                  value: d,
                                                  label: hoursText.days[d],
                                             }))}
                                             value={days}
                                             onChange={(next) => {
                                                  setDays(next)
                                                  form.clearError('days')
                                             }}
                                             invalid={Boolean(form.errors.days)}
                                        />
                                   </Field>
                                   <div className="grid grid-cols-2 gap-3">
                                        <Field
                                             id={form.id('opens')}
                                             label={hoursText.opens}
                                             error={form.error('opens')}
                                             required
                                        >
                                             <TimeSelect
                                                  id={form.id('opens')}
                                                  name="opens"
                                                  label={hoursText.opens}
                                                  value={opens}
                                                  onChange={setOpens}
                                                  locale={locale}
                                                  required
                                             />
                                        </Field>
                                        <Field
                                             id={form.id('closes')}
                                             label={hoursText.closes}
                                             error={form.error('closes')}
                                             required
                                        >
                                             <TimeSelect
                                                  id={form.id('closes')}
                                                  name="closes"
                                                  label={hoursText.closes}
                                                  value={closes}
                                                  onChange={setCloses}
                                                  locale={locale}
                                                  required
                                             />
                                        </Field>
                                   </div>
                              </Section>

                              <Section title={copy.wifi}>
                                   <div className="grid gap-4 sm:grid-cols-2">
                                        <Field
                                             id={form.id('wifiName')}
                                             label={copy.wifiName}
                                             error={form.error('wifiName')}
                                        >
                                             {text(
                                                  'wifiName',
                                                  OUTLET_LIMITS.wifiName,
                                                  profile.wifi.name,
                                                  { autoComplete: 'off' },
                                             )}
                                        </Field>
                                        <Field
                                             id={form.id('wifiPassword')}
                                             label={copy.wifiPassword}
                                             error={form.error('wifiPassword')}
                                        >
                                             {text(
                                                  'wifiPassword',
                                                  OUTLET_LIMITS.wifiPassword,
                                                  profile.wifi.password,
                                                  { autoComplete: 'off', spellCheck: false },
                                             )}
                                        </Field>
                                   </div>
                                   <div className="flex items-start justify-between gap-4">
                                        <div>
                                             <p className="text-sm font-medium text-ink">
                                                  {copy.wifiShow}
                                             </p>
                                             <p className="text-xs text-ink-3">
                                                  {copy.wifiShowHint}
                                             </p>
                                        </div>
                                        <Toggle
                                             name="wifiShow"
                                             checked={wifiShow}
                                             onChange={setWifiShow}
                                             label={copy.wifiShow}
                                        />
                                   </div>
                              </Section>
                         </div>
                    )
               }}
          </TokScanFormModal>
     )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
     return (
          <section className="space-y-4">
               <div>
                    <h3 className="text-sm font-semibold text-ink">{title}</h3>
                    {note && <p className="text-xs text-ink-3">{note}</p>}
               </div>
               {children}
          </section>
     )
}
