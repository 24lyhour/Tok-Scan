'use client'

import { useTranslations } from '@/i18n/client'
import { WEEKDAYS } from '@/modules/tenancy/rules'

import type { MenuSchedule } from '../../types'

/** "All day" · "Every day · 11:00–14:30" · "Mon Tue Wed · 17:00–22:00" */
export function useScheduleLabel() {
     const copy = useTranslations('catalog').m.menus
     const days = useTranslations('onboarding').m.outlet.days
     return (schedule: MenuSchedule) => {
          if (schedule.type === 'allDay') return copy.allDay
          const when =
               schedule.days.length === WEEKDAYS.length
                    ? copy.everyDay
                    : WEEKDAYS.filter((d) => schedule.days.includes(d))
                           .map((d) => days[d])
                           .join(' ')
          return `${when} · ${schedule.opens}–${schedule.closes}`
     }
}
