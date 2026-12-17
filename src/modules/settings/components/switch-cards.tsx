'use client'

import { type ReactNode, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { Toggle } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'

import { saveServiceSwitch } from '../service/actions'
import type { BranchSwitch } from '../validation/service.schema'
import { SettingsSection } from './settings-section'

/** One card: its title, the switch's label, what on and off mean, and an optional tip */
export type SwitchRow<F extends BranchSwitch> = {
     field: F
     title: string
     label: string
     on: string
     off: string
     tip?: ReactNode
}

/**
 * A branch's switches, one card each (Kitchen & service, POS): each **saves the moment it is
 * flipped** (decided 2026-12-04) with a "Saved" toast; no Save button, so a page left open can't
 * overwrite a newer choice. A failed save puts the switch back and says so.
 */
export function SwitchCards<F extends BranchSwitch>({
     rows,
     values: saved,
     note,
     canEdit,
}: {
     rows: SwitchRow<F>[]
     values: Record<F, boolean>
     /** Under each card's title: "For this branch only" */
     note: string
     canEdit: boolean
}) {
     const { m } = useTranslations('settings')
     const common = useTranslations('common').m
     const [values, setValues] = useState(saved)
     const [pending, startTransition] = useTransition()

     const flip = (field: F, on: boolean) => {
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

     return (
          <div className="space-y-5">
               <fieldset disabled={!canEdit || pending} className="space-y-5">
                    {rows.map((row) => (
                         <SettingsSection key={row.field} title={row.title} note={note}>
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
                              {row.tip}
                         </SettingsSection>
                    ))}
               </fieldset>
               {!canEdit && <p className="text-sm text-ink-3">{m.readOnly}</p>}
          </div>
     )
}
