import { describe, expect, it } from 'vitest'

import { drawerCurrenciesOf, shownCurrencies } from '@/modules/tenancy/rules'

import {
     closeDrawerSchema,
     openDrawerSchema,
     requiredAmounts,
     validateDrawer,
} from './drawer.schema'

const both = { usd: true, khr: true }

describe('drawer amounts: typed, even 0 (decided 2026-12-16)', () => {
     it('an empty amount is refused, not taken as 0', () => {
          const result = validateDrawer(
               openDrawerSchema,
               { float: '', floatKhr: '  ' },
               requiredAmounts('open', both),
          )
          expect(!result.ok && result.fieldErrors).toEqual({
               float: 'amountRequired',
               floatKhr: 'amountRequired',
          })
     })

     it('0 typed is fine', () => {
          const result = validateDrawer(
               openDrawerSchema,
               { float: '0', floatKhr: '0' },
               requiredAmounts('open', both),
          )
          expect(result).toEqual({ ok: true, data: { float: 0, floatKhr: 0 } })
     })

     it('a currency the branch does not count is not required (sent as 0)', () => {
          const dollars = { usd: true, khr: false }
          expect(requiredAmounts('open', dollars)).toEqual(['float'])
          expect(requiredAmounts('close', dollars)).toEqual(['countedUsd', 'leftUsd'])
          expect(requiredAmounts('continue', { usd: false, khr: true })).toEqual(['countedKhr'])
     })

     it('keeps the schema’s own errors for the fields typed', () => {
          const result = validateDrawer(
               closeDrawerSchema,
               { countedUsd: '10', countedKhr: '', leftUsd: '20', leftKhr: '0' },
               requiredAmounts('close', both),
          )
          expect(!result.ok && result.fieldErrors).toEqual({
               countedKhr: 'amountRequired',
               leftUsd: 'leftTooMuch',
          })
     })
})

describe('drawer currencies of a branch', () => {
     it('both by default; never both off', () => {
          expect(drawerCurrenciesOf({})).toEqual(both)
          expect(drawerCurrenciesOf({ cashDrawer: { usd: true, khr: false } })).toEqual({
               usd: true,
               khr: false,
          })
          expect(drawerCurrenciesOf({ cashDrawer: { usd: false, khr: false } })).toEqual(both)
     })

     it('one switched off still shows while the drawer holds some of it', () => {
          const dollars = { usd: true, khr: false }
          expect(shownCurrencies(dollars)).toEqual(dollars)
          expect(shownCurrencies(dollars, { usd: 10, khr: 4000 })).toEqual(both)
     })
})
