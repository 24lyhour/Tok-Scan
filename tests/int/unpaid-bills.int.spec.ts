/**
 * My shift's "bills not paid yet" warning at Clock out (decided 2026-12-16), against real Payload +
 * Postgres: a bill = an open visit with an order still to pay — paid, cancelled and closed visits
 * don't count, nor another branch's. Creates its own restaurant and removes it afterwards.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import type { Organization, Outlet, Table, User } from '@/payload-types'

vi.mock('server-only', () => ({}))

const { unpaidBillsAt } = await import('@/modules/staff/server/unpaid')

const run = Date.now().toString(36)
let payload: Payload
let owner: User
let org: Organization
let city: Outlet
let river: Outlet
let table: Table
let seq = 0

type Status = 'pending' | 'served' | 'completed' | 'cancelled'

/** A visit at the branch with one order per status given */
async function visit(outlet: Outlet, sessionStatus: 'open' | 'closed', orders: Status[]) {
     const n = ++seq
     const now = new Date().toISOString()
     const session = await payload.create({
          collection: 'table-sessions',
          data: {
               tenant: org.id,
               outlet: outlet.id,
               table: table.id,
               type: 'dine_in',
               number: `UB-${run}-${n}`,
               status: sessionStatus,
               startedAt: now,
          },
          depth: 0,
          overrideAccess: true,
     })
     for (const [i, status] of orders.entries()) {
          await payload.create({
               collection: 'orders',
               data: {
                    tenant: org.id,
                    outlet: outlet.id,
                    table: table.id,
                    type: 'dine_in',
                    session: session.id,
                    number: `UB-${run}-${n}-${i}`,
                    status,
                    source: 'qr',
                    items: [{ name: { en: 'Amok' }, unitPrice: 5, quantity: 1, lineTotal: 5 }],
                    subtotal: 5,
                    serviceCharge: 0,
                    vat: 0,
                    total: 5,
                    placedAt: now,
               },
               depth: 0,
               overrideAccess: true,
          })
     }
}

const count = (outlet: Outlet) =>
     unpaidBillsAt(payload, { organizationId: org.id, outletId: outlet.id })

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `unpaid-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'owner',
          },
          overrideAccess: true,
     })
     org = await payload.create({
          collection: 'organizations',
          data: {
               name: `IT Unpaid ${run}`,
               slug: `it-unpaid-${run}`,
               code: `U${run}`.slice(0, 6).toUpperCase(),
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
     table = await payload.create({
          collection: 'tables',
          data: { tenant: org.id, outlet: city.id, number: 1, label: 'T01', qrKey: `ub${run}` },
          overrideAccess: true,
     })
})

afterAll(async () => {
     if (!payload || !org) return
     const mine = { tenant: { equals: org.id } }
     for (const collection of ['orders', 'table-sessions', 'tables', 'outlets'] as const) {
          await payload.delete({ collection, where: mine, overrideAccess: true })
     }
     await payload.delete({ collection: 'organizations', id: org.id, overrideAccess: true })
     await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
})

describe('bills not paid yet at a branch', () => {
     it('none yet: 0', async () => {
          expect(await count(city)).toBe(0)
     })

     it('counts open visits with an order still to pay — one per visit', async () => {
          await visit(city, 'open', ['served', 'pending']) // 1 bill, 2 orders
          await visit(city, 'open', ['served']) // 1 bill
          await visit(city, 'open', ['completed', 'cancelled']) // paid / cancelled: none
          await visit(city, 'closed', ['served']) // closed visit: none
          await visit(river, 'open', ['served']) // another branch
          expect(await count(city)).toBe(2)
          expect(await count(river)).toBe(1)
     })
})
