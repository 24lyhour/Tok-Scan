/**
 * Clock times as "HH:MM" (24 h) — the format forms post and the database stores.
 * "HH:MM" strings compare correctly as text ("09:30" < "22:00").
 */

/** "00:00", "00:30" … "23:30" — every `step` minutes, optionally only between `min` and `max` (inclusive). */
export function timeSlots(step = 30, range: { min?: string; max?: string } = {}): string[] {
     const all = Array.from({ length: Math.floor((24 * 60) / step) }, (_, i) => {
          const minutes = i * step
          return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
     })
     return all.filter((t) => (!range.min || t >= range.min) && (!range.max || t <= range.max))
}

/** Closing at or before opening = after midnight (a bar open 18:00 → 02:00). */
export function isOvernight(opens: string, closes: string): boolean {
     return closes <= opens
}

/** "HH:MM", 00:00–23:59 */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

/** Restaurants are in Cambodia (Module 14: timezone Asia/Phnom_Penh) */
export const RESTAURANT_TIME_ZONE = 'Asia/Phnom_Penh'

/** The month where the restaurant is, as YYMM (2612) — running numbers start again each month */
export function monthAtRestaurant(now = new Date()): string {
     const parts = new Intl.DateTimeFormat('en-GB', {
          year: '2-digit',
          month: '2-digit',
          timeZone: RESTAURANT_TIME_ZONE,
     }).formatToParts(now)
     const part = (type: Intl.DateTimeFormatPartTypes) =>
          parts.find((p) => p.type === type)?.value ?? '00'
     return `${part('year')}${part('month')}`
}

/**
 * The clock where the restaurant is (not where the server runs): weekday ("mon"…"sun") and time
 * ("HH:MM") — for "Open today" and which menu is on now.
 */
export function clockAtRestaurant(now = new Date()): { weekday: string; time: string } {
     const parts = new Intl.DateTimeFormat('en-US', {
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
          timeZone: RESTAURANT_TIME_ZONE,
     }).formatToParts(now)
     const part = (type: Intl.DateTimeFormatPartTypes) =>
          parts.find((p) => p.type === type)?.value ?? ''
     return { weekday: part('weekday').toLowerCase(), time: `${part('hour')}:${part('minute')}` }
}

/** A day at the restaurant (Phnom Penh), as YYYY-MM-DD */
export function dayAtRestaurant(now = new Date()): string {
     return new Intl.DateTimeFormat('en-CA', {
          timeZone: RESTAURANT_TIME_ZONE,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
     }).format(now)
}

/** The day after (YYYY-MM-DD) */
export function nextDay(day: string): string {
     const d = new Date(`${day}T00:00:00Z`)
     d.setUTCDate(d.getUTCDate() + 1)
     return d.toISOString().slice(0, 10)
}

/** 00:00 of that day at the restaurant — Cambodia is UTC+7 all year (no summer time) */
export const startOfRestaurantDay = (day: string): Date => new Date(`${day}T00:00:00+07:00`)
