import { describe, expect, it } from 'vitest'

import type { GuestMenuCategory } from '@/modules/catalog/rules'

import { offlineSaleSchema, offlineTabSchema } from '../validation/offline-sale.schema'
import type { BillOrder } from './bill'
import {
     OFFLINE_SNAPSHOT_VERSION,
     type OfflineSale,
     type OfflineSnapshot,
     type OfflineTab,
     offlineLines,
     offlineReceiptNumber,
     offlineSaleInput,
     offlineTabInput,
     offlineTables,
     offlineTotals,
     snapshotProblem,
     tabBill,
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
     tables: [],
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

     describe('tables', () => {
          const dineIn = { serviceChargePercent: 5, vatPercent: 10 }
          // Ordered online before the internet went: $20 + 5 % service + VAT on both = $23.10
          const onlineOrder: BillOrder = {
               id: 41,
               number: 'ORD-20261216-0007',
               status: 'preparing',
               items: [{ name: 'Lok lak', options: [], quantity: 2, lineTotal: 20 }],
               subtotal: 20,
               serviceCharge: 1,
               vat: 2.1,
               total: 23.1,
          }
          const round = {
               id: '8d0c3b9e-1f7a-4a52-9a0e-2b6f4c1d7e33',
               at: '2026-12-16T05:10:00.000Z',
               lines: offlineLines(
                    [
                         {
                              dish: 7,
                              choices: [{ group: 0, choice: 0 }],
                              unitPrice: 5,
                              quantity: 2,
                              note: '',
                         },
                    ],
                    categories,
               ),
               note: '',
               by: 'Dara',
          }
          const tab = (over: Partial<OfflineTab> = {}): OfflineTab => ({
               id: 'f1c7a2d4-5b6e-4f80-9c1d-3e2a4b5c6d70',
               organizationId: 1,
               outletId: 2,
               table: { id: 5, label: 'T05' },
               online: {
                    sessionId: 90,
                    startedAt: '2026-12-16T04:00:00.000Z',
                    orders: [onlineOrder],
                    discount: 0,
               },
               startedAt: '2026-12-16T05:00:00.000Z',
               taxes: dineIn,
               rounds: [round],
               paid: null,
               ...over,
          })

          it('bills what was open online plus the rounds sent offline, like the server', () => {
               const { lines, totals } = tabBill(tab(), 'en')
               expect(lines.map((l) => [l.name, l.quantity, l.amount])).toEqual([
                    ['Lok lak', 2, 20],
                    ['Fish amok', 2, 10],
               ])
               // Round: $10 + 5 % service ($0.50) + VAT 10 % of $10.50 ($1.05) = $11.55
               expect(totals).toEqual({
                    subtotal: 30,
                    discount: 0,
                    serviceCharge: 1.5,
                    vat: 3.15,
                    total: 34.65,
               })
          })

          it('takes the visit’s discount off everything on the bill', () => {
               const t = tab()
               const { totals } = tabBill({ ...t, online: { ...t.online!, discount: 10 } }, 'en')
               expect(totals).toEqual({
                    subtotal: 30,
                    discount: 3,
                    serviceCharge: 1.35,
                    vat: 2.84,
                    total: 31.19,
               })
          })

          it('shows each table with its tab, else its online bill — unless a tab here paid it', () => {
               const tables = [
                    { id: 5, label: 'T05', open: tab().online },
                    { id: 6, label: 'T06', open: null },
               ]
               // Nothing done offline yet: T05 shows its online bill, T06 is free
               expect(
                    offlineTables(tables, []).map((e) => [e.tab, e.online?.sessionId ?? null]),
               ).toEqual([
                    [null, 90],
                    [null, null],
               ])
               // Paid offline: T05 is free again (its online bill is settled)
               const paid = tab({
                    paid: {
                         at: '2026-12-16T05:30:00.000Z',
                         receipt: 'OFF-A1B2-0002',
                         total: 34.65,
                         rate: 4100,
                         by: 'Dara',
                         cash: {
                              received: 40,
                              receivedKhr: 0,
                              changeIn: 'usd',
                              change: { usd: 5.35, khr: 0 },
                         },
                    },
               })
               expect(offlineTables(tables, [paid])[0]).toEqual({
                    table: tables[0],
                    tab: null,
                    online: null,
               })
               // New guests at T06, started offline
               const open = tab({ id: 'b', table: { id: 6, label: 'T06' }, online: null })
               expect(offlineTables(tables, [open])[1]).toEqual({
                    table: tables[1],
                    tab: open,
                    online: null,
               })
          })

          it('sends the rounds, the online orders’ ids and the payment the server checks', () => {
               const input = offlineTabInput(
                    tab({
                         paid: {
                              at: '2026-12-16T05:30:00.000Z',
                              receipt: 'OFF-A1B2-0002',
                              total: 34.65,
                              rate: 4100,
                              by: 'Dara',
                              cash: {
                                   received: 40,
                                   receivedKhr: 0,
                                   changeIn: 'usd',
                                   change: { usd: 5.35, khr: 0 },
                              },
                         },
                         problem: 'failed',
                    }),
               )
               expect(input).not.toHaveProperty('problem')
               expect(input.table).toBe(5)
               expect(input.online).toEqual({ sessionId: 90, orders: [41] })
               expect(input.paid?.cash).toEqual({ received: 40, receivedKhr: 0, changeIn: 'usd' })
               expect(offlineTabSchema.safeParse(input).success).toBe(true)
               // Not paid yet, started offline: only its rounds
               expect(
                    offlineTabSchema.safeParse(offlineTabInput(tab({ online: null }))).success,
               ).toBe(true)
          })
     })
})
