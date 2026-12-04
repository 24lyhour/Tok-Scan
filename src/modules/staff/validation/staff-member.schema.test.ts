import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { pinSchema, staffMemberSchema } from './staff-member.schema'

const form = (values: Record<string, string>) =>
     validate(staffMemberSchema, {
          name: 'Dara',
          role: 'waiter',
          outletId: '3',
          autoClock: 'on',
          ...values,
     })
const errorsOf = (result: ReturnType<typeof form>) => (result.ok ? null : result.fieldErrors)

describe('staffMemberSchema', () => {
     it('a new staff member: name, role, branch and a 4-digit PIN', () => {
          const result = form({ pin: '0420', shiftKey: 'm1' })
          expect(result.ok && result.data).toMatchObject({
               name: 'Dara',
               role: 'waiter',
               outletId: 3,
               autoClock: true,
               pin: '0420',
               shiftKey: 'm1',
          })
          expect(errorsOf(form({}))).toEqual({ pin: 'required' })
          expect(errorsOf(form({ pin: '12a4' }))).toEqual({ pin: 'pinFormat' })
          const bad = validate(staffMemberSchema, { name: '', role: 'chef', pin: '1234' })
          expect(errorsOf(bad)).toEqual({
               name: 'required',
               role: 'required',
               outletId: 'branchInvalid',
          })
     })

     it('editing keeps the PIN when it is left empty', () => {
          const result = form({ id: '7', pin: '', autoClock: 'off' })
          expect(result.ok && result.data).toMatchObject({ id: 7, pin: '', autoClock: false })
     })

     it('the PIN pad takes exactly 4 digits', () => {
          expect(pinSchema.safeParse('0007').success).toBe(true)
          expect(pinSchema.safeParse('123').success).toBe(false)
          expect(pinSchema.safeParse('12345').success).toBe(false)
     })
})
