/**
 * A custom period of days ("2026-11-01" to "2026-11-30") read from a page address — shared by the
 * Sales summary and Analytics, pure.
 */
import { addDays, isBusinessDay } from '@/modules/tenancy/rules'

/** At most this many days in one report (a quarter) */
export const MAX_REPORT_DAYS = 92

export type DayRange = { from: string; to: string }

/** Days from `from` to `to`, both included */
export const daysBetween = (from: string, to: string) =>
     Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1

/**
 * The days asked for, made safe: a missing or wrong `from` is today, a missing `to` is `from`;
 * nothing after today; dates the wrong way round are swapped; longer than a quarter is cut short
 * (keeping the end).
 */
export function parseDayRange(fromParam: unknown, toParam: unknown, today: string): DayRange {
     const clamp = (day: string) => (day > today ? today : day)
     let from = clamp(isBusinessDay(fromParam) ? fromParam : today)
     let to = clamp(isBusinessDay(toParam) ? toParam : from)
     if (to < from) [from, to] = [to, from]
     if (daysBetween(from, to) > MAX_REPORT_DAYS) from = addDays(to, -(MAX_REPORT_DAYS - 1))
     return { from, to }
}
