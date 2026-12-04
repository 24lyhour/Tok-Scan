/** Add / edit a staff member — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { requiredText, switchField, type SchemaField } from '@/shared/lib/validation'

import {
     PIN_PATTERN,
     STAFF_MEMBER_LIMITS,
     STAFF_ROLES,
} from '../collections/staff-members/constants'

/** A 4-digit PIN; '' = keep the current one (edit) */
const pinField = z
     .string()
     .trim()
     .refine((v) => v === '' || PIN_PATTERN.test(v), 'pinFormat')

export const staffMemberSchema = z
     .object({
          /** Hidden: set when editing */
          id: z.preprocess(
               (v) => (v === '' || v == null ? undefined : v),
               z.coerce.number().int().positive().optional(),
          ),
          name: requiredText(STAFF_MEMBER_LIMITS.name),
          role: z.enum(STAFF_ROLES, { message: 'required' }),
          /** The branch they work in (defaults to the one the owner is working in) */
          outletId: z.coerce.number({ message: 'branchInvalid' }).int().positive('branchInvalid'),
          /** The shift they work ('' = none) */
          shiftKey: z.string().trim().max(STAFF_MEMBER_LIMITS.shiftKey, 'tooLong').default(''),
          /** On = their time follows their shift */
          autoClock: switchField(),
          pin: pinField.default(''),
     })
     // A new staff member needs a PIN to sign in
     .refine((v) => v.id !== undefined || v.pin !== '', { path: ['pin'], message: 'required' })

export type StaffMemberField = SchemaField<typeof staffMemberSchema>
export type StaffMemberInput = z.output<typeof staffMemberSchema>

/** Field order on screen (the first invalid one gets focus) */
export const STAFF_MEMBER_FIELDS: readonly StaffMemberField[] = [
     'name',
     'role',
     'outletId',
     'shiftKey',
     'pin',
]

/** The PIN pad: exactly 4 digits */
export const pinSchema = z.string().regex(PIN_PATTERN, 'pinFormat')

/** Exit staff mode: the owner's password */
export const exitStaffModeSchema = z.object({ password: z.string().min(1, 'required').max(200) })
