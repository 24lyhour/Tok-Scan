import 'server-only'

import { APIError, ValidationError } from 'payload'

import { isMenuErrorCode, type MenuErrorCode } from '../validation/errors'

/**
 * A Payload error → our error code. Collection hooks throw codes (`categoryInUse`,
 * `categoryInvalid`); a field-level code is returned for that field, anything unknown → generic.
 */
export function menuErrorFrom<F extends string>(
     error: unknown,
     fields: readonly F[] = [],
): { formError?: MenuErrorCode; fieldErrors?: Partial<Record<F, MenuErrorCode>> } {
     if (error instanceof ValidationError) {
          for (const issue of error.data.errors) {
               const field = fields.find((f) => f === issue.path)
               if (field && isMenuErrorCode(issue.message)) {
                    const fieldErrors: Partial<Record<F, MenuErrorCode>> = {}
                    fieldErrors[field] = issue.message
                    return { fieldErrors }
               }
               if (isMenuErrorCode(issue.message)) return { formError: issue.message }
          }
     }
     if (error instanceof APIError && isMenuErrorCode(error.message)) {
          return { formError: error.message }
     }
     return { formError: 'generic' }
}
