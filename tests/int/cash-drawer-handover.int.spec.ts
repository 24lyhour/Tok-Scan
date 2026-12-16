/**
 * Cash drawer handovers (Module 03 item 21) against real Payload + Postgres: taking over another
 * cashier's open drawer closes it and opens the new one in **one transaction** — when a later write
 * fails, the first drawer is still open and nothing new is saved. Same for opening from the last
 * shift's cash with cash added. Creates its own restaurant and removes it afterwards.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import type { Organization, Outlet, StaffMember, User } from '@/payload-types'

vi.mock('server-only', () => ({}))

const {
     closeDrawer,
     continueDrawer,
     findCarryOver,
     findOpenDrawer,
     openDrawer,
     openFromLastShift,
} = await import('@/modules/billing/server/drawer')

type Cashier = Parameters<typeof openDrawer>[0]

const run = Date.now().toString(36)
let payload: Payload
let owner: User
let org: Organization
let outlet: Outlet
let vanna: StaffMember
let rithy: StaffMember

const cashierOf = (member: StaffMember): Cashier =>
     ({
          payload,
          user: owner,
          organization: org,
          outlet,
          member: { id: member.id, name: member.name, role: 'cashier' },
     }) as Cashier
const scope = () => ({ organizationId: org.id, outletId: outlet.id })
const openOf = (member: StaffMember) =>
     findOpenDrawer(payload, scope(), { overrideAccess: true }, { staff: member.id })
const addedAtHandover = { usd: 5, khr: 0, reason: 'Added at handover' }

/** The next payload.create for this collection throws (as a lost connection would) */
function failCreate(collection: 'cash-drawers' | 'cash-movements') {
     const create = payload.create.bind(payload)
     vi.spyOn(payload, 'create').mockImplementation(((args: { collection: string }) => {
          if (args.collection === collection) return Promise.reject(new Error('write failed'))
          return create(args as Parameters<typeof create>[0])
     }) as typeof payload.create)
}

async function movementsOf(drawerId: number) {
     const { docs } = await payload.find({
          collection: 'cash-movements',
          where: { drawer: { equals: drawerId } },
          depth: 0,
          overrideAccess: true,
     })
     return docs
}

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `drawer-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'owner',
          },
          overrideAccess: true,
     })
     org = await payload.create({
          collection: 'organizations',
          data: {
               name: `IT Drawer ${run}`,
               slug: `it-drawer-${run}`,
               code: `D${run}`.slice(0, 6).toUpperCase(),
               owner: owner.id,
          },
          overrideAccess: true,
     })
     outlet = await payload.create({
          collection: 'outlets',
          data: { name: 'City', tenant: org.id },
          overrideAccess: true,
     })
     ;[vanna, rithy] = await Promise.all(
          ['Vanna', 'Rithy'].map((name) =>
               payload.create({
                    collection: 'staff-members',
                    data: {
                         tenant: org.id,
                         outlet: outlet.id,
                         name,
                         role: 'cashier',
                         pinDigest: `it-pin-${run}-${name}`,
                    },
                    depth: 0,
                    overrideAccess: true,
               }),
          ),
     )
})

afterEach(() => {
     vi.restoreAllMocks()
})

afterAll(async () => {
     if (!payload || !org) return
     const mine = { tenant: { equals: org.id } }
     for (const collection of [
          'cash-movements',
          'cash-drawers',
          'staff-members',
          'outlets',
     ] as const) {
          await payload.delete({ collection, where: mine, overrideAccess: true })
     }
     await payload.delete({ collection: 'organizations', id: org.id, overrideAccess: true })
     await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
})

describe('taking over a drawer', () => {
     const count = { countedUsd: 30, countedKhr: 0, note: '' }

     it('Vanna opens her drawer with $30', async () => {
          expect(await openDrawer(cashierOf(vanna), { float: 30, floatKhr: 0 })).toEqual({
               ok: true,
          })
     })

     it('opening the new drawer fails: Vanna’s stays open, Rithy has none', async () => {
          const from = (await openOf(vanna))!
          failCreate('cash-drawers')
          const result = await continueDrawer(cashierOf(rithy), from.id, count, addedAtHandover)
          expect(result.ok).toBe(false)
          vi.restoreAllMocks()
          const still = (await openOf(vanna))!
          expect(still.id).toBe(from.id)
          expect(still.status).toBe('open')
          expect(still.handedTo ?? null).toBeNull()
          expect(still.countedUsd ?? null).toBeNull()
          expect(await openOf(rithy)).toBeNull()
     })

     it('the cash added fails: nothing is saved either', async () => {
          const from = (await openOf(vanna))!
          failCreate('cash-movements')
          const result = await continueDrawer(cashierOf(rithy), from.id, count, addedAtHandover)
          expect(result.ok).toBe(false)
          vi.restoreAllMocks()
          expect((await openOf(vanna))?.status).toBe('open')
          expect(await openOf(rithy)).toBeNull()
     })

     it('all goes through: Vanna’s closes handed to Rithy, his opens with $30 + $5 added', async () => {
          const from = (await openOf(vanna))!
          const result = await continueDrawer(cashierOf(rithy), from.id, count, addedAtHandover)
          expect(result).toEqual({ ok: true, difference: 0, differenceKhr: 0 })
          expect(await openOf(vanna)).toBeNull()
          const closed = await payload.findByID({
               collection: 'cash-drawers',
               id: from.id,
               depth: 0,
               overrideAccess: true,
          })
          expect(closed).toMatchObject({ status: 'closed', handedTo: 'Rithy', leftUsd: 30 })
          const mine = (await openOf(rithy))!
          expect(mine).toMatchObject({ float: 30, continuedFrom: from.id, handoverAdded: 5 })
          const added = await movementsOf(mine.id)
          expect(added.map((m) => [m.kind, m.currency, m.amount])).toEqual([['in', 'USD', 5]])
     })
})

describe('opening from the last shift’s cash', () => {
     it('the cash added fails: no drawer opens and the cash left is still there', async () => {
          // Rithy closes, leaving $20 for the next shift
          const his = (await openOf(rithy))!
          const closed = await closeDrawer(cashierOf(rithy), his.id, {
               countedUsd: 35,
               countedKhr: 0,
               note: '',
               left: { usd: 20, khr: 0 },
          })
          expect(closed.ok).toBe(true)
          expect((await findCarryOver(payload, scope(), { overrideAccess: true }))?.id).toBe(his.id)

          failCreate('cash-movements')
          const result = await openFromLastShift(
               cashierOf(vanna),
               his.id,
               { usd: 20, khr: 0 },
               addedAtHandover,
          )
          expect(result.ok).toBe(false)
          vi.restoreAllMocks()
          expect(await openOf(vanna)).toBeNull()
          expect((await findCarryOver(payload, scope(), { overrideAccess: true }))?.id).toBe(his.id)

          // Again, nothing failing: opens with $20 + $5
          const opened = await openFromLastShift(
               cashierOf(vanna),
               his.id,
               { usd: 20, khr: 0 },
               addedAtHandover,
          )
          expect(opened).toEqual({ ok: true })
          const mine = (await openOf(vanna))!
          expect(mine).toMatchObject({ float: 20, continuedFrom: his.id })
          expect((await movementsOf(mine.id)).map((m) => m.amount)).toEqual([5])
     })
})
