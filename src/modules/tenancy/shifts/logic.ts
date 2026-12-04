/**
 * Work shifts (Sales summary report), pure. A restaurant sets up to 6 shifts by clock time, each
 * on or off (e.g. Morning 06:00–14:00 · Afternoon 14:00–22:00 · Night 22:00–06:00); a branch uses
 * them or sets its own. No shift on = one "All day" shift.
 *
 * The BUSINESS DAY starts when the first shift starts and lasts 24 h, so a night shift that ends
 * after midnight still belongs to the day it started (an order at 02:00 on 3 Dec counts in 2 Dec's
 * Night shift). Times are Phnom Penh time (UTC+7, no daylight saving). Orders placed when no shift
 * is on go to "outside shifts", so a day's total always equals the sum of its rows.
 */
import { TIME_PATTERN } from '@/shared/lib/time'

/** Enough for breakfast · lunch · afternoon · dinner · late night, and one more */
export const MAX_SHIFTS = 6
export const SHIFT_NAME_MAX = 30

/** The reports' own buckets: their tokens ('all-day', 'outside') */
export const RESERVED_SHIFT_NAMES = ['all-day', 'outside'] as const
/** …and what the reports call them, in every language (en · km · zh), compared without case,
 *  spaces, hyphens or underscores — so no shift shows up as a second "All day" */
const RESERVED_LABELS = [
     ...RESERVED_SHIFT_NAMES,
     'all day',
     'outside shifts',
     'ពេញមួយថ្ងៃ',
     'ក្រៅវេន',
     '全天',
     '班次以外',
]
const plain = (name: string) => name.toLowerCase().replace(/[\s_-]+/g, '')
const RESERVED = new Set(RESERVED_LABELS.map(plain))
export const isReservedShiftName = (name: string) => RESERVED.has(plain(name))
export const SHIFT_MODES = ['restaurant', 'own'] as const
export type ShiftMode = (typeof SHIFT_MODES)[number]

/** As stored on organizations / outlets (Payload array rows) */
export type ShiftSetting = {
     id?: string | null
     name?: string | null
     starts?: string | null
     ends?: string | null
     active?: boolean | null
}

/** A shift in use: `starts` in minutes after midnight, `minutes` long (1–1440) */
export type Shift = { key: string; name: string; starts: number; minutes: number }

/** No shift switched on: the whole business day is one shift (named by the page) */
export const ALL_DAY: Shift = { key: 'all-day', name: '', starts: 0, minutes: 24 * 60 }
/** Orders placed while no shift is on */
export const OUTSIDE_SHIFTS = { key: 'outside', name: '' } as const

const DAY_MIN = 24 * 60
const MIN_MS = 60_000
const DAY_MS = DAY_MIN * MIN_MS
/** Phnom Penh is UTC+7 all year — as ordering's startOfRestaurantDay */
const OFFSET_MS = 7 * 60 * MIN_MS

const toMinutes = (time: string) => {
     const [h = 0, m = 0] = time.split(':').map(Number)
     return h * 60 + m
}

/** Same start and end = 24 h; an end before the start = after midnight */
const lengthOf = (starts: number, ends: number) => ((ends - starts + DAY_MIN - 1) % DAY_MIN) + 1

/** The shifts switched on, in the order set (the first one starts the business day) */
export function activeShifts(settings: readonly ShiftSetting[] | null | undefined): Shift[] {
     return (settings ?? []).flatMap((s, i) => {
          if (s.active === false || !s.name?.trim()) return []
          if (!TIME_PATTERN.test(s.starts ?? '') || !TIME_PATTERN.test(s.ends ?? '')) return []
          const starts = toMinutes(s.starts!)
          return [
               {
                    key: s.id || `shift-${i + 1}`,
                    name: s.name.trim(),
                    starts,
                    minutes: lengthOf(starts, toMinutes(s.ends!)),
               },
          ]
     })
}

/**
 * What's wrong with a set of shifts, or null: each one on must start after the one before ends,
 * and together they fit in one business day (24 h from the first one's start).
 */
export function shiftProblem(
     settings: readonly ShiftSetting[] | null | undefined,
): 'shiftOverlap' | 'shiftTooLong' | null {
     const shifts = activeShifts(settings)
     const first = shifts[0]
     if (!first) return null
     let end = 0
     for (const s of shifts) {
          const offset = (s.starts - first.starts + DAY_MIN) % DAY_MIN
          if (offset < end) return 'shiftOverlap'
          end = offset + s.minutes
          if (end > DAY_MIN) return 'shiftTooLong'
     }
     return null
}

/** The shifts a branch works with: its own, or the restaurant's; none on = All day */
export function shiftsFor(
     organization: { shifts?: readonly ShiftSetting[] | null },
     outlet: { shiftMode?: ShiftMode | null; shifts?: readonly ShiftSetting[] | null },
): Shift[] {
     const settings = outlet.shiftMode === 'own' ? outlet.shifts : organization.shifts
     const shifts = activeShifts(settings)
     return shifts.length && !shiftProblem(settings) ? shifts : [ALL_DAY]
}

/** "2026-12-02" (UTC fields of a date already moved to Phnom Penh time) */
const isoDay = (shifted: number) => new Date(shifted).toISOString().slice(0, 10)

/**
 * The business day and shift of a moment (ms): `shift` null = outside every shift.
 */
export function placeInShift(
     ms: number,
     shifts: readonly Shift[],
): { businessDay: string; shift: { key: string; name: string } | null } {
     const dayStart = shifts[0]?.starts ?? 0
     const local = ms + OFFSET_MS
     const minute = Math.floor((((local % DAY_MS) + DAY_MS) % DAY_MS) / MIN_MS)
     // Before the first shift's start: still the previous business day
     const businessDay = isoDay(minute >= dayStart ? local : local - DAY_MS)
     const offset = (minute - dayStart + DAY_MIN) % DAY_MIN
     const shift = shifts.find((s) => {
          const from = (s.starts - dayStart + DAY_MIN) % DAY_MIN
          return offset >= from && offset < from + s.minutes
     })
     return { businessDay, shift: shift ? { key: shift.key, name: shift.name } : null }
}

/** When a business day starts and ends (ms), for these shifts */
export function businessDayBounds(
     day: string,
     shifts: readonly Shift[],
): { from: number; to: number } {
     const midnight = Date.parse(`${day}T00:00:00+07:00`)
     const from = midnight + (shifts[0]?.starts ?? 0) * MIN_MS
     return { from, to: from + DAY_MS }
}

/**
 * When the business day running at `ms` started (ms): today's first-shift start in Phnom Penh, or
 * yesterday's while it is still before it (the night shift belongs to the day it started). What is
 * older is "earlier days" on the POS, the Orders page and the kitchen.
 */
export function businessDayStart(ms: number, shifts: readonly Shift[]): number {
     return businessDayBounds(placeInShift(ms, shifts).businessDay, shifts).from
}

/** Is this a business day written "YYYY-MM-DD"? */
export const isBusinessDay = (value: unknown): value is string =>
     typeof value === 'string' &&
     /^\d{4}-\d{2}-\d{2}$/.test(value) &&
     !Number.isNaN(Date.parse(`${value}T00:00:00Z`))

/** The business day `days` after (or before, negative) `day` */
export const addDays = (day: string, days: number) =>
     isoDay(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS)

/** "06:00" ↔ minutes, for showing a shift's times */
export const timeOf = (minutes: number) =>
     `${String(Math.floor((minutes % DAY_MIN) / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/**
 * When `shift` runs on business `day` (ms): a night shift 22:00–06:00 of 2 Dec ends on 3 Dec at
 * 06:00. `shifts` = the branch's shifts (the first one starts the business day).
 */
export function shiftWindow(
     day: string,
     shift: Shift,
     shifts: readonly Shift[],
): { from: number; to: number } {
     const dayStart = shifts[0]?.starts ?? 0
     const { from: dayFrom } = businessDayBounds(day, shifts)
     const from = dayFrom + ((shift.starts - dayStart + DAY_MIN) % DAY_MIN) * MIN_MS
     return { from, to: from + shift.minutes * MIN_MS }
}
