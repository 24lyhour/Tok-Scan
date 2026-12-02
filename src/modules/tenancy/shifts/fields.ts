import type { Field, TextFieldSingleValidation } from 'payload'
import { array, text } from 'payload/shared'

import { TIME_PATTERN } from '@/shared/lib/time'

import { ACCOUNT_CODE_MAX, ACCOUNT_DEFAULTS, ACCOUNT_IDS } from '../accounting/constants'
import {
     isReservedShiftName,
     MAX_SHIFTS,
     SHIFT_NAME_MAX,
     shiftProblem,
     type ShiftSetting,
} from './logic'

const time = (name: 'starts' | 'ends'): Field => ({
     name,
     type: 'text',
     required: true,
     validate: (value: unknown) =>
          (typeof value === 'string' && TIME_PATTERN.test(value)) || 'Use HH:MM (24 h)',
})

/**
 * Up to 3 work shifts by clock time, each on or off (organizations: the restaurant's; outlets: a
 * branch's own). The same rules as the Settings form (shifts/logic → shiftProblem).
 */
export const shiftsField = (description: string): Field => ({
     name: 'shifts',
     type: 'array',
     maxRows: MAX_SHIFTS,
     admin: { description },
     // A custom validate replaces Payload's own, so it runs that first (maxRows)
     validate: (rows, options) => {
          const base = array(rows, options)
          if (base !== true) return base
          return (Array.isArray(rows) && shiftProblem(rows as ShiftSetting[])) || true
     },
     fields: [
          {
               name: 'name',
               type: 'text',
               required: true,
               maxLength: SHIFT_NAME_MAX,
               // Payload's own text checks (required, maxLength) first, then the reserved names
               validate: ((value, options) => {
                    const base = text(value, options)
                    if (base !== true) return base
                    return typeof value === 'string' && isReservedShiftName(value)
                         ? 'This name is kept for the reports — choose another.'
                         : true
               }) satisfies TextFieldSingleValidation,
          },
          time('starts'),
          time('ends'),
          { name: 'active', type: 'checkbox', defaultValue: true },
     ],
})

/** The restaurant's chart-of-accounts codes for the Sales summary journal */
export const accountsField: Field = {
     name: 'accounts',
     type: 'group',
     admin: {
          description:
               'Account codes for the Sales summary journal (Settings → Shifts & accounting)',
     },
     fields: ACCOUNT_IDS.map((id) => ({
          name: id,
          type: 'text' as const,
          maxLength: ACCOUNT_CODE_MAX,
          defaultValue: ACCOUNT_DEFAULTS[id],
     })),
}
