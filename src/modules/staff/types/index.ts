/**
 * Staff types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collections' constants.ts, form types from validation/.
 */
import type { StaffMember, StaffShift } from '@/payload-types'

import type { StaffPresence } from '../collections/staff-members/constants'
import type { SignOutKind } from '../collections/staff-sign-ins/constants'

/** Database */
export type { StaffMember, StaffShift }

/** Allowed values */
export type { ClockMode, StaffPresence, StaffRole } from '../collections/staff-members/constants'
export type { ShiftCloser, StaffShiftStatus } from '../collections/staff-shifts/constants'
export type { SignOutKind } from '../collections/staff-sign-ins/constants'

/** Errors and form results */
export type { StaffErrorCode, StaffFormState, StaffResult } from '../validation/errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { StaffMemberField, StaffMemberInput } from '../validation/staff-member.schema'

/** The end-of-shift report saved on a closed shift */
export type { ShiftReport } from '../logic/shift-sales'

/** Screens: a row of the /staff team list */
export type StaffMemberRow = Pick<StaffMember, 'id' | 'name' | 'role' | 'shiftKey'> & {
     /** The branch they work in (their PIN signs in on its devices) */
     outletId: number
     autoClock: boolean
     active: boolean
     presence: StaffPresence
     /**
      * Their open shift: when it started (ms) and its id (the owner can close it); `drawerOpen`:
      * their cash drawer is still open (a warning when the owner closes the shift)
      */
     openShift: { id: number; since: number; drawerOpen: boolean } | null
     lastActiveAt: number | null
     /** Their latest PIN sign-in (last 14 days): still on, or when and how it ended */
     signIn: SignInEntry | null
}

/** One shift of a person, in their detail (decided 2026-12-04), times in ms; numbers once closed */
export type ShiftEntry = {
     id: number
     outletId: number
     /** The shift's name ("Lunch"), '' when they clocked in by hand */
     shiftName: string
     /** The shift's planned window that day (ms), when it had one */
     planned: { from: number; to: number } | null
     /** Minutes late at clock-in / left early, once closed */
     lateMinutes: number | null
     earlyMinutes: number | null
     clockIn: number
     clockOut: number | null
     open: boolean
     workedMinutes: number | null
     breakMinutes: number | null
     served: number | null
     total: number | null
}

/** One PIN sign-in on a staff device (decided 2026-12-04), times in ms */
export type SignInEntry = {
     id: number
     staffId: number
     outletId: number
     /** "Chrome · Mac" */
     deviceLabel: string
     signedInAt: number
     /** Null while still signed in */
     signedOutAt: number | null
     how: SignOutKind | 'open'
}

/** A shift the owner can give someone (the branch's shifts, not "All day") */
export type ShiftOption = { key: string; name: string; from: string; to: string }

/** A browser in staff mode, in the Staff page's device list (decided 2026-12-04) */
export type StaffDeviceRow = {
     id: number
     /** "Chrome · Mac" */
     label: string
     outletId: number
     startedByName: string
     startedAt: number
     lastSeenAt: number | null
     /** Used in the last few minutes */
     activeNow: boolean
     /** Who is signed in with their PIN now (signed in less than 12 h ago), else null */
     staffNow: string | null
}

/** A branch of the restaurant, with the shifts it works (Staff form: Branch, then Work shift) */
export type BranchOption = { id: number; name: string; shifts: ShiftOption[] }
