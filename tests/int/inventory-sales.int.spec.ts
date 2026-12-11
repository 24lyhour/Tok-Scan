/**
 * Sales take stock (Module 17 spec §4.4) against real Payload + Postgres: an order that reaches the
 * guest (served) takes its dishes' recipes out of the branch's sales location — once — and a void
 * afterwards puts them back; an order cancelled before it was served moves nothing. Creates its own
 * restaurant with a unique suffix and removes it afterwards.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import type {
     Organization,
     Outlet,
     Product,
     StockItem,
     StockLocation,
     Table,
     User,
} from '@/payload-types'

vi.mock('server-only', () => ({}))

const run = Date.now().toString(36)
let payload: Payload
let owner: User
let org: Organization
let outlet: Outlet
let table: Table
let kitchen: StockLocation
let store: StockLocation
let fish: StockItem
let milk: StockItem
let amok: Product
let seq = 0

/** How much of an item is on hand at a location */
async function onHand(item: StockItem, location: StockLocation) {
     const { docs } = await payload.find({
          collection: 'stock-levels',
          where: { item: { equals: item.id }, location: { equals: location.id } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0]?.quantity ?? 0
}

/** An order of `quantity` Fish Amok at the table, in the kitchen's hands */
async function amokOrder(quantity: number) {
     const n = ++seq
     const now = new Date().toISOString()
     const session = await payload.create({
          collection: 'table-sessions',
          data: {
               tenant: org.id,
               outlet: outlet.id,
               table: table.id,
               type: 'dine_in',
               number: `ITS-${run}-${n}`,
               status: 'open',
               startedAt: now,
          },
          depth: 0,
          overrideAccess: true,
     })
     return payload.create({
          collection: 'orders',
          data: {
               tenant: org.id,
               outlet: outlet.id,
               table: table.id,
               type: 'dine_in',
               session: session.id,
               number: `ORD-${run}-${n}`,
               status: 'preparing',
               source: 'qr',
               items: [
                    {
                         product: amok.id,
                         name: { en: 'Fish Amok' },
                         unitPrice: 6.5,
                         quantity,
                         lineTotal: 6.5 * quantity,
                    },
               ],
               subtotal: 6.5 * quantity,
               serviceCharge: 0,
               vat: 0,
               total: 6.5 * quantity,
               placedAt: now,
               activity: [{ at: now, status: 'preparing', by: 'Dara' }],
          },
          depth: 0,
          overrideAccess: true,
          context: { serverWrite: true },
     })
}

const setStatus = (id: number, status: 'served' | 'completed' | 'cancelled') =>
     payload.update({
          collection: 'orders',
          id,
          data: { status },
          depth: 0,
          overrideAccess: true,
          context: { serverWrite: true },
     })

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `stock-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'owner',
          },
          overrideAccess: true,
     })
     org = await payload.create({
          collection: 'organizations',
          data: {
               name: `IT Stock ${run}`,
               slug: `it-stock-${run}`,
               code: `S${run}`.slice(0, 6).toUpperCase(),
               owner: owner.id,
          },
          overrideAccess: true,
     })
     outlet = await payload.create({
          collection: 'outlets',
          data: { name: 'S1', tenant: org.id },
          overrideAccess: true,
     })
     table = await payload.create({
          collection: 'tables',
          data: { tenant: org.id, outlet: outlet.id, number: 1, label: 'T01', qrKey: `stk${run}` },
          overrideAccess: true,
     })
     ;[store, kitchen] = await Promise.all([
          payload.create({
               collection: 'stock-locations',
               data: { tenant: org.id, outlet: outlet.id, name: 'Store room', kind: 'store' },
               overrideAccess: true,
          }),
          payload.create({
               collection: 'stock-locations',
               data: {
                    tenant: org.id,
                    outlet: outlet.id,
                    name: 'Kitchen',
                    kind: 'kitchen',
                    salesDefault: true,
               },
               overrideAccess: true,
          }),
     ])
     ;[fish, milk] = await Promise.all([
          payload.create({
               collection: 'stock-items',
               data: {
                    tenant: org.id,
                    name: { en: 'Fish fillet' },
                    group: 'meat_fish',
                    baseUnit: 'g',
                    buyFactor: 1,
                    averageCost: 0.008,
               },
               overrideAccess: true,
          }),
          payload.create({
               collection: 'stock-items',
               data: {
                    tenant: org.id,
                    name: { en: 'Coconut milk' },
                    group: 'dairy',
                    baseUnit: 'ml',
                    buyFactor: 1,
                    averageCost: 0.003,
               },
               overrideAccess: true,
          }),
     ])
     const category = await payload.create({
          collection: 'categories',
          data: { tenant: org.id, name: { en: 'Khmer' } },
          overrideAccess: true,
     })
     amok = await payload.create({
          collection: 'products',
          data: {
               tenant: org.id,
               category: category.id,
               name: { en: 'Fish Amok' },
               price: 6.5,
               status: 'active',
          },
          overrideAccess: true,
     })
     // Fish Amok = 180 g fish + 100 ml coconut milk
     await payload.create({
          collection: 'recipes',
          data: {
               tenant: org.id,
               product: amok.id,
               lines: [
                    { item: fish.id, quantity: 180 },
                    { item: milk.id, quantity: 100 },
               ],
          },
          overrideAccess: true,
     })
})

afterAll(async () => {
     if (!payload || !org) return
     const mine = { tenant: { equals: org.id } }
     for (const collection of [
          'stock-movements',
          'stock-levels',
          'recipes',
          'orders',
          'table-sessions',
          'tables',
          'products',
          'categories',
          'stock-locations',
          'stock-items',
          'outlets',
     ] as const) {
          await payload.delete({ collection, where: mine, overrideAccess: true })
     }
     await payload.delete({ collection: 'organizations', id: org.id, overrideAccess: true })
     await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
})

describe('sold dishes take their recipes out of stock', () => {
     it('served: 2 Fish Amok take 360 g fish and 200 ml milk from the kitchen, once', async () => {
          const order = await amokOrder(2)
          expect(await onHand(fish, kitchen)).toBe(0)

          await setStatus(order.id, 'served')
          expect(await onHand(fish, kitchen)).toBe(-360)
          expect(await onHand(milk, kitchen)).toBe(-200)
          // The store room is not the sales location
          expect(await onHand(fish, store)).toBe(0)

          const { docs } = await payload.find({
               collection: 'stock-movements',
               where: { order: { equals: order.id } },
               depth: 0,
               overrideAccess: true,
          })
          expect(docs.map((d) => [d.kind, d.quantity, d.reason, d.by]).sort()).toEqual(
               [
                    ['sale', -200, order.number, 'Dara'],
                    ['sale', -360, order.number, 'Dara'],
               ].sort(),
          )
          // Served → completed (paid): nothing more comes out
          await setStatus(order.id, 'completed')
          expect(await onHand(fish, kitchen)).toBe(-360)
     })

     it('voided after it was served: everything goes back', async () => {
          const before = await onHand(fish, kitchen)
          const order = await amokOrder(1)
          await setStatus(order.id, 'served')
          expect(await onHand(fish, kitchen)).toBe(before - 180)
          await setStatus(order.id, 'cancelled')
          expect(await onHand(fish, kitchen)).toBe(before)
          const { docs } = await payload.find({
               collection: 'stock-movements',
               where: { order: { equals: order.id }, kind: { equals: 'sale_return' } },
               depth: 0,
               overrideAccess: true,
          })
          expect(docs).toHaveLength(2)
     })

     it('cancelled before it was served: nothing moves', async () => {
          const before = await onHand(fish, kitchen)
          const order = await amokOrder(3)
          await setStatus(order.id, 'cancelled')
          expect(await onHand(fish, kitchen)).toBe(before)
          const { totalDocs } = await payload.count({
               collection: 'stock-movements',
               where: { order: { equals: order.id } },
               overrideAccess: true,
          })
          expect(totalDocs).toBe(0)
     })
})
