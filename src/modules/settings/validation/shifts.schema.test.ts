import { describe, expect, it } from 'vitest'

import { ACCOUNT_DEFAULTS } from '@/modules/tenancy/rules'

import { validate } from './errors'
import { defaultSlotTimes, SHIFT_SLOTS, shiftsSchema } from './shifts.schema'

/** What the form posts: every slot per group (times always set), switches as "on" / "off" */
function form(over: Record<string, string> = {}) {
     const values: Record<string, string> = {
          mode: 'restaurant',
          drawerUsd: 'on',
          drawerKhr: 'on',
          ...ACCOUNT_DEFAULTS,
     }
     for (const g of ['org', 'own']) {
          SHIFT_SLOTS.forEach((n, i) => {
               values[`${g}${n}Name`] = ''
               values[`${g}${n}Starts`] = defaultSlotTimes(i).starts
               values[`${g}${n}Ends`] = defaultSlotTimes(i).ends
               values[`${g}${n}Active`] = 'off'
          })
     }
     return { ...values, ...over }
}

describe('shiftsSchema', () => {
     it('no shift on: nothing to save (= All day), default account codes', () => {
          const result = validate(shiftsSchema, form())
          expect(result.ok && result.data).toEqual({
               organization: { shifts: [], accounts: ACCOUNT_DEFAULTS },
               outlet: {
                    shiftMode: 'restaurant',
                    shifts: undefined,
                    cashDrawer: { usd: true, khr: true },
               },
          })
     })

     it('cash drawer: one currency may be off, never both', () => {
          const dollars = validate(shiftsSchema, form({ drawerKhr: 'off' }))
          expect(dollars.ok && dollars.data.outlet.cashDrawer).toEqual({ usd: true, khr: false })
          const none = validate(shiftsSchema, form({ drawerUsd: 'off', drawerKhr: 'off' }))
          expect(!none.ok && none.fieldErrors).toEqual({ drawerUsd: 'drawerCurrency' })
     })

     it('saves the named slots, on or off, keeping their ids', () => {
          const result = validate(
               shiftsSchema,
               form({
                    org1Id: 'abc',
                    org1Name: ' Morning ',
                    org1Active: 'on',
                    org3Name: 'Night',
               }),
          )
          expect(result.ok && result.data.organization.shifts).toEqual([
               { id: 'abc', name: 'Morning', starts: '06:00', ends: '14:00', active: true },
               { name: 'Night', starts: '22:00', ends: '06:00', active: false },
          ])
     })

     it('saves up to 6 shifts: six 4-hour shifts fill the day', () => {
          const names = ['Breakfast', 'Lunch', 'Afternoon', 'Dinner', 'Late', 'Night']
          const over: Record<string, string> = {}
          names.forEach((name, i) => {
               const at = (h: number) => `${String(h % 24).padStart(2, '0')}:00`
               over[`org${i + 1}Name`] = name
               over[`org${i + 1}Active`] = 'on'
               over[`org${i + 1}Starts`] = at(6 + i * 4)
               over[`org${i + 1}Ends`] = at(10 + i * 4)
          })
          const result = validate(shiftsSchema, form(over))
          expect(result.ok && result.data.organization.shifts.map((s) => s.name)).toEqual(names)
          expect(result.ok && result.data.organization.shifts[5]).toMatchObject({
               starts: '02:00',
               ends: '06:00',
          })
     })

     it('a shift in use needs a name', () => {
          const result = validate(shiftsSchema, form({ org2Active: 'on' }))
          expect(!result.ok && result.fieldErrors).toEqual({ org2Name: 'shiftName' })
     })

     it('keeps "All day" and "Outside" for the reports', () => {
          const result = validate(
               shiftsSchema,
               form({ org1Name: 'Outside', org1Active: 'on', org2Name: ' All Day ' }),
          )
          expect(!result.ok && result.fieldErrors).toEqual({
               org1Name: 'shiftReserved',
               org2Name: 'shiftReserved',
          })
     })

     it('refuses overlapping shifts on the whole set', () => {
          const result = validate(
               shiftsSchema,
               form({
                    org1Name: 'A',
                    org1Active: 'on',
                    org1Ends: '15:00',
                    org2Name: 'B',
                    org2Active: 'on',
               }),
          )
          expect(!result.ok && result.fieldErrors).toEqual({ orgShifts: 'shiftOverlap' })
     })

     it('checks and saves the branch’s own shifts only when it uses them', () => {
          const broken = {
               own1Name: 'X',
               own1Active: 'on',
               own1Ends: '23:00',
               own2Name: 'Y',
               own2Active: 'on',
          }
          expect(validate(shiftsSchema, form(broken)).ok).toBe(true)
          const result = validate(shiftsSchema, form({ ...broken, mode: 'own' }))
          expect(!result.ok && result.fieldErrors).toEqual({ ownShifts: 'shiftOverlap' })

          const own = validate(
               shiftsSchema,
               form({ mode: 'own', own1Name: 'Lunch', own1Active: 'on' }),
          )
          expect(own.ok && own.data.outlet).toEqual({
               shiftMode: 'own',
               shifts: [{ name: 'Lunch', starts: '06:00', ends: '14:00', active: true }],
               cashDrawer: { usd: true, khr: true },
          })
     })

     it('account codes: letters, digits, dots, dashes', () => {
          expect(validate(shiftsSchema, form({ sales: '4000-01' })).ok).toBe(true)
          const result = validate(shiftsSchema, form({ vat: '', clearing: 'a b' }))
          expect(!result.ok && result.fieldErrors).toEqual({
               vat: 'accountCode',
               clearing: 'accountCode',
          })
     })
})
