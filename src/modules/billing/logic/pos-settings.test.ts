import { describe, expect, it } from 'vitest'

import { autoPrintsReceipt, autoSendsOffline } from './pos-settings'

describe('POS settings', () => {
     it('prints the receipt by itself only when switched on', () => {
          expect(autoPrintsReceipt({})).toBe(false)
          expect(autoPrintsReceipt({ autoPrintReceipt: null })).toBe(false)
          expect(autoPrintsReceipt({ autoPrintReceipt: true })).toBe(true)
     })

     it('sends offline sales by itself unless switched off', () => {
          expect(autoSendsOffline({})).toBe(true)
          expect(autoSendsOffline({ offlineAutoSync: null })).toBe(true)
          expect(autoSendsOffline({ offlineAutoSync: false })).toBe(false)
     })
})
