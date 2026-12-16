/** A staff shift is open (working) or closed (its report saved). Plain data. */
export const STAFF_SHIFT_STATUSES = ['open', 'closed'] as const
export type StaffShiftStatus = (typeof STAFF_SHIFT_STATUSES)[number]

/** Who closed a shift: the staff member, the owner, or the server (time ran out) */
export const SHIFT_CLOSERS = ['staff', 'owner', 'auto'] as const
export type ShiftCloser = (typeof SHIFT_CLOSERS)[number]

/** An auto shift may open this long before its start (Module 12 spec §5) */
export const EARLY_SIGN_IN_MINUTES = 30
/** A manual shift still open after this long was forgotten: the server closes it */
export const FORGOTTEN_AFTER_HOURS = 16
/**
 * A manual shift with a planned end still open this long after it was forgotten (decided
 * 2026-12-15): the server closes it, clocked out at the planned end
 */
export const FORGOTTEN_AFTER_END_MINUTES = 60
/** Breaks in one shift */
export const MAX_BREAKS = 20
