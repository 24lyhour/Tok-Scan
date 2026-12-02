import 'server-only'

import { APIError, ValidationError } from 'payload'

import { isStaffErrorCode, type StaffErrorCode } from '../validation/errors'

/** A Payload error → our error code (collection hooks throw codes); anything else → generic */
export function staffErrorFrom(error: unknown): StaffErrorCode {
     if (error instanceof APIError && isStaffErrorCode(error.message)) return error.message
     if (error instanceof ValidationError) {
          const code = error.data.errors.map((e) => e.message).find(isStaffErrorCode)
          if (code) return code
     }
     // The unique (branch, PIN) index
     if (error instanceof Error && /pin_?digest|unique/i.test(error.message)) return 'pinTaken'
     return 'generic'
}
