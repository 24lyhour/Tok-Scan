/**
 * Stocktakes (Module 17 spec §3.7, §4.3) against real Payload + Postgres: a count lists what the
 * location keeps with what was expected; one open count per location; Complete sets the stock to
 * what was counted — compared with the stock at that moment, so a sale during the count is not
 * taken twice — with one `adjust` ledger line; never completed twice, never by another branch;
 * Cancel changes nothing. Creates its own restaurant with two branches and removes it afterwards.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import type { Organization, Outlet, StockItem, StockLocation, User } from '@/payload-types'

vi.mock('server-only', () => ({}))

const { startStocktake, saveStocktakeCounts, completeStocktake, cancelStocktake } =
     await import('@/modules/inventory/server/stocktakes')
const { adjustStock } = await import('@/modules/inventory/server/ledger')
const { writeMovement } = await import('@/modules/inventory/server/stock-writes')

const run = Date.now().toString(36)
let payload: Payload
let owner: User
let org: Organization
let city: Outlet
let river: Outlet
let store: StockLocation
let rice: StockItem

const who = { by: 'Dara', staff: null }
const cityScope = () => ({ organizationId: org.id, outletId: city.id, organizationCode: org.code })
const riverScope = () => ({ organizationId: org.id, outletId: river.id })

/** How much rice the store room has */
async function onHand() {
     const { docs } = await payload.find({
          collection: 'stock-levels',
          where: { item: { equals: rice.id }, location: { equals: store.id } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0]?.quantity ?? 0
}

const stocktake = (id: number) =>
     payload.findByID({ collection: 'stocktakes', id, depth: 0, overrideAccess: true })

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `stocktake-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'owner',
          },
          overrideAccess: true,
     })
     org = await payload.create({
          collection: 'organizations',
          data: {
               name: `IT Stocktake ${run}`,
               slug: `it-stocktake-${run}`,
               code: `S${run}`.slice(0, 6).toUpperCase(),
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
     store = await payload.create({
          collection: 'stock-locations',
          data: { tenant: org.id, outlet: city.id, name: 'Store room', kind: 'store' },
          overrideAccess: true,
     })
     rice = await payload.create({
          collection: 'stock-items',
          data: {
               tenant: org.id,
               outlets: [city.id],
               name: { en: 'Jasmine rice' },
               baseUnit: 'g',
               buyFactor: 1,
               averageCost: 0.0012,
          },
          overrideAccess: true,
     })
     await adjustStock(
          payload,
          cityScope(),
          { item: rice.id, location: store.id, mode: 'add', quantity: 10_000, reason: 'Opening' },
          who,
     )
})

afterAll(async () => {
     if (!payload || !org) return
     const mine = { tenant: { equals: org.id } }
     for (const collection of [
          'stock-movements',
          'stock-levels',
          'stocktakes',
          'stock-locations',
          'stock-items',
          'outlets',
     ] as const) {
          await payload.delete({ collection, where: mine, overrideAccess: true })
     }
     await payload.delete({ collection: 'organizations', id: org.id, overrideAccess: true })
     await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
})

describe('stocktakes', () => {
     let id: number
     let number: string

     it('starts with every item the location keeps and what was expected', async () => {
          const started = await startStocktake(
               payload,
               cityScope(),
               { location: store.id, note: 'Month end' },
               who,
          )
          expect(started).toMatchObject({ ok: true })
          if (!started.ok) return
          id = started.id
          number = started.number
          expect(number).toMatch(new RegExp(`^STK-${org.code}-\\d{4}-00001$`))
          const doc = await stocktake(id)
          expect(doc.status).toBe('counting')
          expect(doc.lines).toHaveLength(1)
          expect(doc.lines?.[0]).toMatchObject({ item: rice.id, expected: 10_000, counted: null })
     })

     it('allows one open count per location', async () => {
          const again = await startStocktake(
               payload,
               cityScope(),
               { location: store.id, note: '' },
               who,
          )
          expect(again).toEqual({ ok: false, error: 'alreadyOpen' })
     })

     it('refuses to complete before anything is counted', async () => {
          expect(await completeStocktake(payload, cityScope(), id, who)).toEqual({
               ok: false,
               error: 'nothingCounted',
          })
     })

     it('sets the stock to what was counted, a sale meanwhile not taken twice', async () => {
          expect(
               await saveStocktakeCounts(payload, cityScope(), {
                    id,
                    counts: [{ item: rice.id, counted: 9000 }],
               }),
          ).toEqual({ ok: true })
          // 500 g sold after the shelf was counted, before Complete
          await writeMovement(payload, undefined, {
               scope: { organizationId: org.id, outletId: city.id },
               item: { id: rice.id },
               unitCost: rice.averageCost,
               location: store.id,
               kind: 'sale',
               quantity: -500,
               reason: 'ORD-1',
               who,
               at: new Date().toISOString(),
          })
          expect(await onHand()).toBe(9500)

          expect(await completeStocktake(payload, cityScope(), id, who)).toEqual({ ok: true })
          expect(await onHand()).toBe(9000)
          const doc = await stocktake(id)
          expect(doc.status).toBe('completed')
          expect(doc.lines?.[0]).toMatchObject({ expected: 9500, counted: 9000, difference: -500 })
          expect(doc.value).toBe(-0.6)
          const { docs: lines } = await payload.find({
               collection: 'stock-movements',
               where: { reason: { equals: number } },
               depth: 0,
               overrideAccess: true,
          })
          expect(lines).toHaveLength(1)
          expect(lines[0]).toMatchObject({ kind: 'adjust', quantity: -500 })
     })

     it('is never completed twice', async () => {
          expect(await completeStocktake(payload, cityScope(), id, who)).toEqual({
               ok: false,
               error: 'notFound',
          })
          expect(await onHand()).toBe(9000)
     })

     it('another branch cannot touch it; Cancel changes nothing', async () => {
          const started = await startStocktake(
               payload,
               cityScope(),
               { location: store.id, note: '' },
               who,
          )
          if (!started.ok) throw new Error('not started')
          await saveStocktakeCounts(payload, cityScope(), {
               id: started.id,
               counts: [{ item: rice.id, counted: 1 }],
          })
          expect(await completeStocktake(payload, riverScope(), started.id, who)).toEqual({
               ok: false,
               error: 'notFound',
          })
          expect(await cancelStocktake(payload, riverScope(), started.id)).toEqual({
               ok: false,
               error: 'notFound',
          })
          expect(await cancelStocktake(payload, cityScope(), started.id)).toEqual({ ok: true })
          expect((await stocktake(started.id)).status).toBe('cancelled')
          expect(await onHand()).toBe(9000)
     })
})
