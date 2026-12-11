/**
 * Stock transfers (Module 17 spec §3.6) against real Payload + Postgres: inside one branch the stock
 * moves at once; to another branch it leaves now and arrives when that branch receives it (with a
 * shortfall kept on the transfer); a transfer still on its way can be cancelled — never received or
 * cancelled twice, and never by the wrong branch. Creates its own restaurant with two branches and
 * removes it afterwards.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import type { Organization, Outlet, StockItem, StockLocation, User } from '@/payload-types'

vi.mock('server-only', () => ({}))

const { sendTransfer, receiveTransfer, cancelTransfer } =
     await import('@/modules/inventory/server/transfers')
const { adjustStock } = await import('@/modules/inventory/server/ledger')
const { writeMovement } = await import('@/modules/inventory/server/stock-writes')

const run = Date.now().toString(36)
let payload: Payload
let owner: User
let org: Organization
let city: Outlet
let river: Outlet
let cityStore: StockLocation
let cityKitchen: StockLocation
let riverKitchen: StockLocation
let rice: StockItem

const who = { by: 'Dara', staff: null }
const cityScope = () => ({ organizationId: org.id, outletId: city.id, organizationCode: org.code })
const riverScope = () => ({ organizationId: org.id, outletId: river.id })

/** How much rice is on hand at a location */
async function onHand(location: StockLocation) {
     const { docs } = await payload.find({
          collection: 'stock-levels',
          where: { item: { equals: rice.id }, location: { equals: location.id } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0]?.quantity ?? 0
}

async function transferByNumber(number: string) {
     const { docs } = await payload.find({
          collection: 'stock-transfers',
          where: { number: { equals: number } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0]!
}

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `transfer-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'owner',
          },
          overrideAccess: true,
     })
     org = await payload.create({
          collection: 'organizations',
          data: {
               name: `IT Transfer ${run}`,
               slug: `it-transfer-${run}`,
               code: `T${run}`.slice(0, 6).toUpperCase(),
               owner: owner.id,
          },
          overrideAccess: true,
     })
     ;[city, river] = await Promise.all(
          ['City', 'Riverside'].map((name) =>
               payload.create({
                    collection: 'outlets',
                    data: { name, tenant: org.id },
                    overrideAccess: true,
               }),
          ),
     )
     const location = (outlet: Outlet, name: string, kind: 'store' | 'kitchen') =>
          payload.create({
               collection: 'stock-locations',
               data: { tenant: org.id, outlet: outlet.id, name, kind },
               overrideAccess: true,
          })
     ;[cityStore, cityKitchen, riverKitchen] = await Promise.all([
          location(city, 'Store room', 'store'),
          location(city, 'Kitchen', 'kitchen'),
          location(river, 'Kitchen', 'kitchen'),
     ])
     rice = await payload.create({
          collection: 'stock-items',
          data: {
               tenant: org.id,
               name: { en: 'Jasmine rice' },
               group: 'dry_goods',
               baseUnit: 'g',
               buyFactor: 1,
               averageCost: 0.0012,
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
          'stock-transfers',
          'stock-locations',
          'stock-items',
          'outlets',
     ] as const) {
          await payload.delete({ collection, where: mine, overrideAccess: true })
     }
     await payload.delete({ collection: 'organizations', id: org.id, overrideAccess: true })
     await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
})

describe('stock transfers', () => {
     it('inside one branch: moves at once, received, two ledger lines', async () => {
          const sent = await sendTransfer(
               payload,
               cityScope(),
               {
                    from: cityStore.id,
                    to: cityKitchen.id,
                    note: '',
                    lines: [{ item: rice.id, quantity: 5000 }],
               },
               who,
          )
          expect(sent).toMatchObject({ ok: true, received: true })
          if (!sent.ok) return
          expect(sent.number).toMatch(new RegExp(`^TRF-${org.code}-\\d{4}-00001$`))
          expect(await onHand(cityStore)).toBe(-5000)
          expect(await onHand(cityKitchen)).toBe(5000)
          const transfer = await transferByNumber(sent.number)
          expect(transfer.status).toBe('received')
          expect(transfer.lines?.[0]).toMatchObject({ sent: 5000, received: 5000 })
          const { docs } = await payload.find({
               collection: 'stock-movements',
               where: { reason: { equals: sent.number } },
               depth: 0,
               overrideAccess: true,
          })
          expect(docs.map((d) => [d.kind, d.quantity]).sort()).toEqual([
               ['transfer_in', 5000],
               ['transfer_out', -5000],
          ])
     })

     it('to another branch: out now, in when received — with a shortfall kept, once only', async () => {
          const sent = await sendTransfer(
               payload,
               cityScope(),
               {
                    from: cityKitchen.id,
                    to: riverKitchen.id,
                    note: 'for the weekend',
                    lines: [{ item: rice.id, quantity: 2000 }],
               },
               who,
          )
          expect(sent).toMatchObject({ ok: true, received: false })
          if (!sent.ok) return
          expect(await onHand(cityKitchen)).toBe(3000)
          expect(await onHand(riverKitchen)).toBe(0)
          const transfer = await transferByNumber(sent.number)
          expect(transfer.status).toBe('sent')

          // The sending branch can't receive it
          expect(
               await receiveTransfer(
                    payload,
                    { organizationId: org.id, outletId: city.id },
                    { id: transfer.id, received: [] },
                    who,
               ),
          ).toEqual({ ok: false, error: 'notFound' })

          // Riverside receives 1,800 g of the 2,000 g sent
          expect(
               await receiveTransfer(
                    payload,
                    riverScope(),
                    { id: transfer.id, received: [{ item: rice.id, quantity: 1800 }] },
                    { by: 'Sokha', staff: null },
               ),
          ).toEqual({ ok: true })
          expect(await onHand(riverKitchen)).toBe(1800)
          const done = await transferByNumber(sent.number)
          expect(done.status).toBe('received')
          expect(done.receivedBy).toBe('Sokha')
          expect(done.lines?.[0]).toMatchObject({ sent: 2000, received: 1800 })

          // Never twice
          expect(
               await receiveTransfer(payload, riverScope(), { id: transfer.id, received: [] }, who),
          ).toEqual({ ok: false, error: 'notFound' })
          expect(await onHand(riverKitchen)).toBe(1800)
     })

     it('cancelled while on its way: the stock goes back; only by the sending branch', async () => {
          const sent = await sendTransfer(
               payload,
               cityScope(),
               {
                    from: cityKitchen.id,
                    to: riverKitchen.id,
                    note: '',
                    lines: [{ item: rice.id, quantity: 1000 }],
               },
               who,
          )
          if (!sent.ok) throw new Error('not sent')
          expect(await onHand(cityKitchen)).toBe(2000)
          const transfer = await transferByNumber(sent.number)

          expect(await cancelTransfer(payload, riverScope(), transfer.id, who)).toEqual({
               ok: false,
               error: 'notFound',
          })
          expect(
               await cancelTransfer(
                    payload,
                    { organizationId: org.id, outletId: city.id },
                    transfer.id,
                    who,
               ),
          ).toEqual({ ok: true })
          expect(await onHand(cityKitchen)).toBe(3000)
          expect((await transferByNumber(sent.number)).status).toBe('cancelled')
          // A cancelled transfer can't be received
          expect(
               await receiveTransfer(payload, riverScope(), { id: transfer.id, received: [] }, who),
          ).toEqual({ ok: false, error: 'notFound' })
          expect(await onHand(riverKitchen)).toBe(1800)
     })

     it('refuses the same location and a location of another restaurant’s branch', async () => {
          expect(
               await sendTransfer(
                    payload,
                    cityScope(),
                    {
                         from: cityKitchen.id,
                         to: cityKitchen.id,
                         note: '',
                         lines: [{ item: rice.id, quantity: 1 }],
                    },
                    who,
               ),
          ).toEqual({ ok: false, error: 'sameLocation' })
          // Sending from Riverside's kitchen while signed in at City
          expect(
               await sendTransfer(
                    payload,
                    cityScope(),
                    {
                         from: riverKitchen.id,
                         to: cityKitchen.id,
                         note: '',
                         lines: [{ item: rice.id, quantity: 1 }],
                    },
                    who,
               ),
          ).toEqual({ ok: false, error: 'notFound' })
     })
})

describe('stock levels under load', () => {
     it('20 sales-style writes at the same moment: none lost, the level equals the ledger', async () => {
          const scope = { organizationId: org.id, outletId: river.id }
          const before = await onHand(riverKitchen)
          // Each in its own transaction, without any lock first — like 20 orders served at once
          await Promise.all(
               Array.from({ length: 20 }, async () => {
                    const transactionID = await payload.db.beginTransaction()
                    const req = transactionID != null ? { transactionID } : undefined
                    await writeMovement(payload, req, {
                         scope,
                         item: { id: rice.id },
                         unitCost: 0.0012,
                         location: riverKitchen.id,
                         kind: 'sale',
                         quantity: -10,
                         reason: 'rush',
                         who,
                         at: new Date().toISOString(),
                    })
                    if (transactionID != null) await payload.db.commitTransaction(transactionID)
               }),
          )
          expect(await onHand(riverKitchen)).toBe(before - 200)
          const { docs } = await payload.find({
               collection: 'stock-movements',
               where: { location: { equals: riverKitchen.id } },
               pagination: false,
               depth: 0,
               overrideAccess: true,
          })
          const ledger = docs.reduce((sum, d) => sum + d.quantity, 0)
          expect(await onHand(riverKitchen)).toBe(Math.round(ledger * 1000) / 1000)
     })

     it('a count waits for a sale in progress, then compares with the real number', async () => {
          const scope = { organizationId: org.id, outletId: river.id }
          // A sale holds the row (not committed yet) while the count starts
          const saleTx = await payload.db.beginTransaction()
          const saleReq = saleTx != null ? { transactionID: saleTx } : undefined
          await writeMovement(payload, saleReq, {
               scope,
               item: { id: rice.id },
               unitCost: 0.0012,
               location: riverKitchen.id,
               kind: 'sale',
               quantity: -100,
               reason: 'slow sale',
               who,
               at: new Date().toISOString(),
          })
          const count = adjustStock(
               payload,
               scope,
               {
                    item: rice.id,
                    location: riverKitchen.id,
                    mode: 'count',
                    quantity: 1000,
                    reason: 'count',
               },
               who,
          )
          await new Promise((resolve) => setTimeout(resolve, 300))
          if (saleTx != null) await payload.db.commitTransaction(saleTx)
          expect(await count).toEqual({ ok: true, changed: true })
          // Counted 1,000 g: the level is exactly what was counted, the sale not lost in between
          expect(await onHand(riverKitchen)).toBe(1000)
     })
})
