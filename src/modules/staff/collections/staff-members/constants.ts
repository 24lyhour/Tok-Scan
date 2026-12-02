/** Staff member values and limits — used by the collection, validation and forms. Plain data. */
export { STAFF_ROLES, type StaffRole } from '@/modules/core'

export const STAFF_MEMBER_LIMITS = { name: 60, shiftKey: 60 } as const

/** A PIN is exactly 4 digits (guide p.24 "4-digit PIN") */
export const PIN_LENGTH = 4
export const PIN_PATTERN = /^\d{4}$/

/** auto = time follows the assigned shift · manual = Clock in / Clock out by hand */
export const CLOCK_MODES = ['auto', 'manual'] as const
export type ClockMode = (typeof CLOCK_MODES)[number]

/** What the Staff page shows for someone right now */
export const STAFF_PRESENCE = ['onShift', 'onBreak', 'offShift', 'inactive'] as const
export type StaffPresence = (typeof STAFF_PRESENCE)[number]
