/**
 * What the daily plan job tells tok-scan staff (server/staff-alert.ts emails it; audit 2026-12-14):
 * - `held`: a renewal not charged again — the earlier ABA payment isn't closed (never charged twice)
 * - `stopped`: auto-renew stopped after AUTO_RENEW_MAX_FAILURES declines
 * - `error`: a restaurant's charge threw (network, ABA, database)
 * - `abaOff`: tok-scan's ABA account is switched off while auto-renews wait to be charged
 * - `emailFailed`: an owner's reminder email couldn't be sent
 * - `jobFailed`: the daily job itself failed
 */
export const STAFF_PROBLEM_KINDS = [
     'held',
     'stopped',
     'error',
     'abaOff',
     'emailFailed',
     'jobFailed',
] as const

export type StaffProblemKind = (typeof STAFF_PROBLEM_KINDS)[number]

export type StaffProblem = {
     kind: StaffProblemKind
     /** The restaurant it is about (not for abaOff / jobFailed) */
     organizationId?: number
     /** The error, shortened */
     message?: string
     /** abaOff: how many auto-renews waited */
     count?: number
}

/** An error as one short line for a staff alert */
export const problemText = (error: unknown) =>
     (error instanceof Error ? error.message : String(error)).slice(0, 200)
