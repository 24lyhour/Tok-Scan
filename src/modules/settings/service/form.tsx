'use client'

import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { Toggle } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import { SettingsSection } from '../components/settings-section'
import type { ServiceSwitch } from '../validation/service.schema'
import { saveServiceSwitch } from './actions'

/**
 * Settings → Kitchen & service: each switch **saves the moment it is flipped** (decided
 * 2026-12-04) with a "Saved" toast; no Save button, so a page left open can't overwrite a newer
 * choice. A failed save puts the switch back and says so.
 */
export function ServiceEditor({
     kitchenDisplay,
     posTables,
     guestPayFirst,
     branch,
     canEdit,
}: {
     kitchenDisplay: boolean
     /** Staff pick the guest's table on the POS (off: no tables, every sale paid first) */
     posTables: boolean
     /** Guests pay their QR order before the kitchen gets it (café, fast food) */
     guestPayFirst: boolean
     /** This branch's name: the settings are per branch */
     branch: string
     canEdit: boolean
}) {
     const { m } = useTranslations('settings')
     const common = useTranslations('common').m
     const copy = m.service
     const [values, setValues] = useState<Record<ServiceSwitch, boolean>>({
          kitchenDisplay,
          posTables,
          guestPayFirst,
     })
     const [pending, startTransition] = useTransition()

     const flip = (field: ServiceSwitch, on: boolean) => {
          const before = values[field]
          setValues((v) => ({ ...v, [field]: on }))
          startTransition(async () => {
               const result = await saveServiceSwitch({ field, on })
               if (result.ok) {
                    toast.success(common.states.saved)
               } else {
                    setValues((v) => ({ ...v, [field]: before }))
                    toast.error(m.errors.generic)
               }
          })
     }

     const rows: { field: ServiceSwitch; title: string; label: string; on: string; off: string }[] =
          [
               {
                    field: 'kitchenDisplay',
                    title: copy.kitchen,
                    label: copy.kitchenLabel,
                    on: copy.kitchenOn,
                    off: copy.kitchenOff,
               },
               {
                    // Decided 2026-12-04: guests may sit where they like, so tables are optional
                    field: 'posTables',
                    title: copy.tables,
                    label: copy.tablesLabel,
                    on: copy.tablesOn,
                    off: copy.tablesOff,
               },
               {
                    // Decided 2026-12-08: pay after eating (the guide's flow) or before the kitchen
                    field: 'guestPayFirst',
                    title: copy.guestPay,
                    label: copy.guestPayLabel,
                    on: copy.guestPayOn,
                    off: copy.guestPayOff,
               },
          ]

     return (
          <div className="space-y-5">
               <fieldset disabled={!canEdit || pending} className="space-y-5">
                    {rows.map((row) => (
                         <SettingsSection
                              key={row.field}
                              title={row.title}
                              note={interpolate(copy.kitchenNote, { branch })}
                         >
                              <div className="flex items-start justify-between gap-4">
                                   <div>
                                        <p className="text-sm font-medium text-ink">{row.label}</p>
                                        <p aria-live="polite" className="text-xs text-ink-3">
                                             {values[row.field] ? row.on : row.off}
                                        </p>
                                   </div>
                                   <Toggle
                                        name={row.field}
                                        checked={values[row.field]}
                                        onChange={(on) => flip(row.field, on)}
                                        label={row.label}
                                   />
                              </div>
                         </SettingsSection>
                    ))}
               </fieldset>
               {!canEdit && <p className="text-sm text-ink-3">{m.readOnly}</p>}
          </div>
     )
}
