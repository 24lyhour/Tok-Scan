/**
 * staff module (Module 12 — docs/modules/12-staff.md). Layout: the CRUD module standard
 * (docs/ARCHITECTURE.md).
 *
 *   collections/   staff-members, staff-shifts (+ constants)          ← payload.ts
 *   logic/         pure: shift time, shift sales + report, clock
 *   server/        PIN digest, wrong-PIN lock, shifts (open / break / close / settle)
 *   validation/    error codes + Zod schemas for the forms
 *   types/         derived types (database, values, forms, screens)
 *   staff-members/ the /staff page (owner): team, add / edit, switch off, roles, staff mode
 *   sign-in/       /staff-sign-in: the PIN pad of a device in staff mode
 *   my-shift/      /my-shift (staff): clock in / out, breaks, my sales, end-of-shift report
 *
 * Public API — what routes in src/app and other modules import.
 */
export * from './collections/staff-members/constants'
export type * from './types'
export { StaffMembersPage, staffMembersMetadata } from './staff-members/page'
export { StaffSignInPage, staffSignInMetadata } from './sign-in/page'
export { MyShiftPage, myShiftMetadata } from './my-shift/page'
export { ClockInReminder } from './my-shift/clock-in-reminder'
export { switchStaff } from './sign-in/actions'
export { loadStaffShifts, type StaffShiftRow } from './server/report'
export { ShiftReportButton } from './components/shift-report-button'
export type { ReportShift } from './components/shift-report-card'
export { type Approver, findApprover } from './server/approver'
// My shift with no internet (billing's offline POS): the shift now, and the steps made offline
export {
     applyOfflineShiftStep,
     type OfflineShiftStep,
     type ShiftNow,
     shiftNow,
} from './server/offline'
