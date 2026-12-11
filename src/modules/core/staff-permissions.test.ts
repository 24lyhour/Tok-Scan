import { describe, expect, it } from 'vitest'

import { PERMISSIONS, permissionsOf } from './staff-permissions'

describe('permissionsOf', () => {
     it('the owner may do everything; nobody may do nothing', () => {
          expect(Object.values(permissionsOf('admin')).every(Boolean)).toBe(true)
          expect(Object.values(permissionsOf(null)).some(Boolean)).toBe(false)
          expect(Object.keys(permissionsOf(null))).toEqual([...PERMISSIONS])
     })

     it('follows the guide’s matrix (p.17)', () => {
          expect(permissionsOf('manager')).toMatchObject({
               viewDashboard: true,
               editMenu: true,
               viewReports: true,
               manageStaff: false,
          })
          expect(permissionsOf('cashier')).toMatchObject({
               processPayments: true,
               applyDiscount: true,
               applyBigDiscount: false,
               viewReports: false,
               // Orders only: no Kitchen screen
               workOrders: true,
               useKitchen: false,
          })
          expect(permissionsOf('kitchen')).toMatchObject({
               workOrders: true,
               useKitchen: true,
               editMenu: false,
          })
          expect(permissionsOf('waiter')).toMatchObject({
               workOrders: true,
               processPayments: false,
               viewDashboard: false,
          })
     })

     it('inventory: the kitchen sees stock and receives goods; transfers are for managers', () => {
          expect(permissionsOf('manager')).toMatchObject({
               viewStock: true,
               receiveStock: true,
               moveStock: true,
          })
          expect(permissionsOf('kitchen')).toMatchObject({
               viewStock: true,
               receiveStock: true,
               moveStock: false,
          })
          for (const role of ['cashier', 'waiter'] as const)
               expect(permissionsOf(role)).toMatchObject({
                    viewStock: false,
                    receiveStock: false,
                    moveStock: false,
               })
     })
})
