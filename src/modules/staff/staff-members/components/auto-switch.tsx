'use client'

import { useOptimistic, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { Toggle } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import type { StaffMemberRow } from '../../types'
import { setStaffAuto } from '../staff-member/actions'

/** A team row's Auto clock-in switch: saves at once (optimistic), a toast if it fails */
export function AutoSwitch({ row }: { row: StaffMemberRow }) {
     const { m } = useTranslations('staff')
     const [on, setOn] = useOptimistic(row.autoClock)
     const [, startTransition] = useTransition()
     return (
          <Toggle
               name={`auto-${row.id}`}
               checked={on}
               label={interpolate(m.team.autoFor, { name: row.name })}
               onChange={(next) =>
                    startTransition(async () => {
                         setOn(next)
                         const result = await setStaffAuto(row.id, next)
                         if (!result.ok) toast.error(m.errors[result.error])
                    })
               }
          />
     )
}
