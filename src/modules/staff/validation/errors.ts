/**
 * Error codes of the staff module. Zod schemas and collection hooks use these codes as their
 * message — never English text; `src/i18n/<lang>/staff.ts → errors` translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const STAFF_ERROR_CODES = [
     'required',
     'tooLong',
     'pinFormat',
     'pinTaken',
     'seatLimit',
     /** Every seat of a smaller plan booked for the next period is taken */
     'seatLimitBooked',
     'branchInvalid',
     /** Moved to another branch: a PIN works in one branch only — a new one is needed */
     'pinNewBranch',
     'pinWrong',
     'pinLocked',
     'passwordWrong',
     'signedOut',
     'alreadyOnShift',
     'notOnShift',
     'onBreak',
     'notOnBreak',
     'tooManyBreaks',
     /** No Telegram group gets the daily summary (or no bot on this server) */
     'summaryNoGroup',
     /** Telegram refused the daily summary */
     'summaryFailed',
     /** Clock out with their cash drawer still open: count and close it first */
     'drawerStillOpen',
     /** Clock in from the last shift's cash: someone took it on meanwhile */
     'carryTaken',
     /** Clock in going on with a drawer left open: the count differs, say why */
     'noteRequired',
     'amountInvalid',
     /** Clock in: a drawer amount left empty — type it, even 0 */
     'amountRequired',
     'generic',
] as const
export type StaffErrorCode = (typeof STAFF_ERROR_CODES)[number]

/** Is this text one of our codes? (errors thrown by collection hooks carry a code) */
export const isStaffErrorCode = (value: unknown): value is StaffErrorCode =>
     STAFF_ERROR_CODES.some((code) => code === value)

/** Validate a schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<StaffErrorCode>()

/** What the server actions return. */
export type StaffFormState<F extends string> = FormState<F, StaffErrorCode>

/** What a one-click action (clock in, a switch…) returns */
export type StaffResult = { ok: true } | { ok: false; error: StaffErrorCode }
