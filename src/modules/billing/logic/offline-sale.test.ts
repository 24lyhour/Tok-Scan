import { describe, expect, it } from 'vitest'

import type { GuestMenuCategory } from '@/modules/catalog/rules'

import { offlineSaleSchema } from '../validation/offline-sale.schema'
import {
     OFFLINE_SNAPSHOT_VERSION,
     type OfflineSale,
     type OfflineSnapshot,
     offlineLines,
     offlineReceiptNumber,
     offlineSaleInput,
     offlineTotals,
     snapshotProblem,
     withoutPhotos,
} from './offline-sale'

const dish = {
     id: 7,
     name: { en: 'Fish amok', km: 'អាម៉ុកត្រី', zh: null },
     price: 5,
     status: 'active',
     description: { en: 'Steamed' },
     category: 1,
     available: true,
     badge: 'none',
     prepMinutes: null,
     photo: { id: 3, url: '/media/amok.webp' },
     optionGroups: [
          {
               name: { en: 'Size' },
               type: 'single',
               required: true,
               choices: [
                    { name: { en: 'Small' }, priceDelta: 0 },
                    { name: { en: 'Large' }, priceDelta: 1.5 },
               ],
          },
     ],
} as unknown as GuestMenuCategory['dishes'][number]
const categories = [{ id: 1, name: { en: 'Mains' }, dishes: [dish] }] as GuestMenuCategory[]

const snapshot = (over: Partial<OfflineSnapshot> = {}): OfflineSnapshot => ({
     v: OFFLINE_SNAPSHOT_VERSION,
     savedAt: '2026-12-16T03:00:00.000Z',
     locale: 'en',
     organization: { id: 1, name: 'Kiri' },
     outlet: { id: 2, name: 'BKK1', address: null, phone: null, vatTin: null },
     cashier: 'Dara',
     categories,
     kitchen: true,
     tablesOn: true,
     taxes: {
          takeaway: { serviceChargePercent: 0, vatPercent: 10 },
          dine_in: { serviceChargePercent: 5, vatPercent: 10 },
     },
     rate: 4100,
     cashOn: true,
     drawerOpen: true,
     rielInDrawer: 0,
     ...over,
})

describe('offline sales', () => {
     it('numbers receipts per device: OFF-<device>-0001', () => {
          expect(offlineReceiptNumber('a1b2c3', 1)).toBe('OFF-A1B2-0001')
          expect(offlineReceiptNumber('x-9', 42)).toBe('OFF-X9-0042')
          expect(offlineReceiptNumber('', 0)).toBe('OFF-POS-0001')
     })

     it('sells only from a recent snapshot, with cash on and the drawer open', () => {
          const at = new Date('2026-12-16T05:00:00.000Z').getTime()
          expect(snapshotProblem(null, at)).toBe('none')
          expect(snapshotProblem({ ...snapshot(), v: 0 as never }, at)).toBe('none')
          expect(snapshotProblem(snapshot(), at)).toBeNull()
          expect(snapshotProblem(snapshot(), at + 8 * 24 * 3600 * 1000)).toBe('old')
          expect(snapshotProblem(snapshot({ cashOn: false }), at)).toBe('cashOff')
          expect(snapshotProblem(snapshot({ drawerOpen: false }), at)).toBe('drawerClosed')
     })

     it('copies each item from the saved menu, with its choices; unknown dishes are left out', () => {
          const lines = offlineLines(
               [
                    {
                         dish: 7,
                         choices: [{ group: 0, choice: 1 }],
                         unitPrice: 6.5,
                         quantity: 2,
                         note: 'no chili',
                    },
                    { dish: 99, choices: [], unitPrice: 1, quantity: 1, note: '' },
               ],
               categories,
          )
          expect(lines).toEqual([
               {
                    dish: 7,
                    name: dish.name,
                    options: [{ group: { en: 'Size' }, choice: { en: 'Large' }, priceDelta: 1.5 }],
                    unitPrice: 6.5,
                    quantity: 2,
                    note: 'no chili',
               },
          ])
          // Takeaway: no service charge, VAT 10 %
          expect(offlineTotals(lines, snapshot().taxes.takeaway)).toEqual({
               subtotal: 13,
               serviceCharge: 0,
               vat: 1.3,
               total: 14.3,
          })
     })

     it('keeps no photos or descriptions in the saved menu', () => {
          const [saved] = withoutPhotos(categories)
          expect(saved?.dishes[0]?.photo).toBeNull()
          expect(saved?.dishes[0]?.description).toBeNull()
          expect(saved?.dishes[0]?.name).toEqual(dish.name)
     })

     it('sends what the server checks, without the device-only fields', () => {
          const lines = offlineLines(
               [
                    {
                         dish: 7,
                         choices: [{ group: 0, choice: 0 }],
                         unitPrice: 5,
                         quantity: 1,
                         note: '',
                    },
               ],
               categories,
          )
          const sale: OfflineSale = {
               id: '3f2b6a52-4a3e-4c1e-9a43-6f1d2c9b8a10',
               receipt: 'OFF-A1B2-0001',
               organizationId: 1,
               outletId: 2,
               at: '2026-12-16T05:00:00.000Z',
               type: 'takeaway',
               guestTag: 'Dara',
               note: '',
               lines,
               taxes: snapshot().taxes.takeaway,
               totals: offlineTotals(lines, snapshot().taxes.takeaway),
               rate: 4100,
               by: 'Dara',
               cash: {
                    received: 10,
                    receivedKhr: 0,
                    changeIn: 'usd',
                    change: { usd: 4.5, khr: 0 },
               },
               problem: 'failed',
          }
          const input = offlineSaleInput(sale)
          expect(input).not.toHaveProperty('receipt')
          expect(input).not.toHaveProperty('problem')
          expect(input.cash).toEqual({ received: 10, receivedKhr: 0, changeIn: 'usd' })
          expect(offlineSaleSchema.safeParse(input).success).toBe(true)
          // Not a device id, or no dishes: refused
          expect(offlineSaleSchema.safeParse({ ...input, id: 'x' }).success).toBe(false)
          expect(offlineSaleSchema.safeParse({ ...input, lines: [] }).success).toBe(false)
     })
})
