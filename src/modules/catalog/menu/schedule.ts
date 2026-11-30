/**
 * Which menu is on now (decided 2026-11-30): a timed menu whose schedule matches beats an all-day
 * one; when no schedule matches, the default menu is shown, with the next timed menu today
 * ("Dinner menu from 17:00"). Pure functions — the guest page, the preview and tests use them.
 */
import { type Weekday, WEEKDAYS } from '@/modules/tenancy/rules'
import { clockAtRestaurant, isOvernight } from '@/shared/lib/time'

import type { MenuScheduleType } from '../collections/menus/constants'

export type MenuSchedule = {
     type: MenuScheduleType
     days: Weekday[]
     opens: string
     closes: string
}
export type ScheduledMenu = { id: number; isDefault: boolean; schedule: MenuSchedule }
export type Clock = { weekday: Weekday; time: string }

const previousDay = (day: Weekday): Weekday =>
     WEEKDAYS[(WEEKDAYS.indexOf(day) + WEEKDAYS.length - 1) % WEEKDAYS.length] ?? day

/** Is this schedule on at `clock`? Times after midnight count for the day the menu started. */
export function isMenuOn(schedule: MenuSchedule, { weekday, time }: Clock): boolean {
     if (schedule.type === 'allDay') return true
     const { days, opens, closes } = schedule
     if (!opens || !closes) return false
     if (!isOvernight(opens, closes))
          return days.includes(weekday) && time >= opens && time < closes
     return (
          (days.includes(weekday) && time >= opens) ||
          (days.includes(previousDay(weekday)) && time < closes)
     )
}

export type MenuNow<T> = {
     /** The menu guests see now (null: the restaurant has no menus — show every category) */
     current: T | null
     /** True when `current` is on by its schedule; false = the default, shown off-hours */
     scheduled: boolean
     /** Off-hours only: the next timed menu that starts later today */
     next: { menu: T; opens: string } | null
}

export function menuNow<T extends ScheduledMenu>(menus: readonly T[], clock: Clock): MenuNow<T> {
     const on = menus.filter((m) => isMenuOn(m.schedule, clock))
     const timed = on.find((m) => m.schedule.type === 'timed')
     const allDay = on.find((m) => m.isDefault) ?? on[0]
     const current = timed ?? allDay ?? null
     if (current) return { current, scheduled: true, next: null }

     const next =
          menus
               .filter(
                    (m) =>
                         m.schedule.type === 'timed' &&
                         m.schedule.days.includes(clock.weekday) &&
                         m.schedule.opens > clock.time,
               )
               .sort((a, b) => a.schedule.opens.localeCompare(b.schedule.opens))[0] ?? null
     return {
          current: menus.find((m) => m.isDefault) ?? menus[0] ?? null,
          scheduled: false,
          next: next ? { menu: next, opens: next.schedule.opens } : null,
     }
}

/**
 * The menu for a guest at one table: the table's own menu (Menu drawer → Tables) at any time;
 * otherwise the menu on now. For the guest QR page.
 */
export function menuForTable<T extends ScheduledMenu>(
     menus: readonly T[],
     tableMenuId: number | null,
     clock: Clock,
): MenuNow<T> {
     const fixed = tableMenuId === null ? undefined : menus.find((m) => m.id === tableMenuId)
     return fixed ? { current: fixed, scheduled: true, next: null } : menuNow(menus, clock)
}

/** The restaurant's clock (Asia/Phnom_Penh) as weekday + "HH:MM" */
export function restaurantClock(now = new Date()): Clock {
     const { weekday, time } = clockAtRestaurant(now)
     return { weekday: WEEKDAYS.find((d) => d === weekday) ?? 'mon', time }
}
