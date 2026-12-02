/**
 * Staff types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collections' constants.ts, form types from validation/.
 */
import type { StaffMember, StaffShift } from '@/payload-types'

import type { StaffPresence } from '../collections/staff-members/constants'

/** Database */
export type { StaffMember, StaffShift }

/** Allowed values */
export type { ClockMode, StaffPresence, StaffRole } from '../collections/staff-members/constants'
export type { ShiftCloser, StaffShiftStatus } from '../collections/staff-shifts/constants'

/** Errors and form results */
export type { StaffErrorCode, StaffFormState, StaffResult } from '../validation/errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { StaffMemberField, StaffMemberInput } from '../validation/staff-member.schema'

/** The end-of-shift report saved on a closed shift */
export type { ShiftReport } from '../logic/shift-sales'

/** Screens: a row of the /staff team list */
export type StaffMemberRow = Pick<StaffMember, 'id' | 'name' | 'role' | 'shiftKey'> & {
     autoClock: boolean
     active: boolean
     presence: StaffPresence
     /** Their open shift: when it started (ms) and its id (the owner can close it) */
     openShift: { id: number; since: number } | null
     lastActiveAt: number | null
}

/** A shift the owner can give someone (the branch's shifts, not "All day") */
export type ShiftOption = { key: string; name: string; from: string; to: string }
