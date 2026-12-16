/**
 * A staff shift's time, pure (Module 12 spec §5): when it ends, breaks, time worked, late / early,
 * and when the server opens (auto) or closes (time ran out) it. Times in ms since 1970.
 */
import {
     EARLY_SIGN_IN_MINUTES,
     FORGOTTEN_AFTER_END_MINUTES,
     FORGOTTEN_AFTER_HOURS,
} from '../collections/staff-shifts/constants'
import type { ClockMode, StaffPresence } from '../collections/staff-members/constants'

const MIN_MS = 60_000

export type Window = { from: number; to: number }
export type Break = { start: number; end: number | null }

/** One stretch of work, as stored */
export type TimeRecord = {
     mode: ClockMode
     clockIn: number
     clockOut: number | null
     /** The assigned shift's window that day (null: no shift set) */
     planned: Window | null
     breaks: readonly Break[]
}

/** When it ends: clocked out, or the end of the auto shift, or (still working) now */
export function endOf(record: TimeRecord, now: number): number {
     if (record.clockOut !== null) return record.clockOut
     if (record.mode === 'auto' && record.planned) return Math.min(now, record.planned.to)
     return now
}

/** The break running now, if any */
export const runningBreak = (record: TimeRecord): Break | undefined =>
     record.breaks.find((b) => b.end === null)

/** Break time inside the shift (a break still running counts until the shift's end / now) */
export function breakMs(record: TimeRecord, now: number): number {
     const end = endOf(record, now)
     return record.breaks.reduce((total, b) => {
          const from = Math.max(b.start, record.clockIn)
          const to = Math.min(b.end ?? end, end)
          return total + Math.max(0, to - from)
     }, 0)
}

/** Time worked: clock in → end, minus breaks */
export const workedMs = (record: TimeRecord, now: number) =>
     Math.max(0, endOf(record, now) - record.clockIn - breakMs(record, now))

/** Minutes late (clocked in after the shift's start); auto shifts are never late */
export const lateMinutes = (record: TimeRecord) =>
     record.mode === 'manual' && record.planned
          ? Math.max(0, Math.round((record.clockIn - record.planned.from) / MIN_MS))
          : 0

/** Minutes left before the shift's end (closed early) */
export const earlyMinutes = (record: TimeRecord) =>
     record.planned && record.clockOut !== null
          ? Math.max(0, Math.round((record.planned.to - record.clockOut) / MIN_MS))
          : 0

/**
 * An open shift that should be closed: its auto window ended, or a manual one was forgotten — an
 * hour after its planned end (decided 2026-12-15), or 16 h after clocking in when none is planned
 */
export function hasRunOut(record: TimeRecord, now: number): boolean {
     if (record.clockOut !== null) return false
     if (record.mode === 'auto' && record.planned) return now >= record.planned.to
     if (record.planned) return now >= record.planned.to + FORGOTTEN_AFTER_END_MINUTES * MIN_MS
     return now - record.clockIn >= FORGOTTEN_AFTER_HOURS * 3600_000
}

/**
 * The clock-out of a forgotten manual shift the server closes: its planned end (never before the
 * clock-in), else 16 h after clocking in — never the late moment someone noticed it
 */
export const forgottenClockOut = (record: TimeRecord) =>
     record.planned
          ? Math.max(record.clockIn, record.planned.to)
          : record.clockIn + FORGOTTEN_AFTER_HOURS * 3600_000

/**
 * Auto: may the shift open now? From 30 min before its start until its end; the clock-in is then
 * the shift's start (the time follows the shift). null = not now.
 */
export function autoClockIn(planned: Window, now: number): number | null {
     return now >= planned.from - EARLY_SIGN_IN_MINUTES * MIN_MS && now < planned.to
          ? planned.from
          : null
}

/** What the Staff page shows for someone now */
export function presenceOf(active: boolean, open: TimeRecord | null, now: number): StaffPresence {
     if (!active) return 'inactive'
     if (!open || hasRunOut(open, now)) return 'offShift'
     return runningBreak(open) ? 'onBreak' : 'onShift'
}

/** Whole minutes */
export const minutesOf = (ms: number) => Math.round(ms / MIN_MS)
