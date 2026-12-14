/**
 * Plan limits while a smaller plan is booked, against real Payload + Postgres: a restaurant on
 * Growth that booked Starter for its next period keeps to Starter's limits from now on (core
 * limitsNow) — no second outlet, no sixth active staff member — so it still fits Starter on the
 * day it starts. Paid already or not; cancelling the change lifts it. Creates its own restaurant.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import type { Organization, Outlet, PlanInvoice, User } from '@/payload-types'

vi.mock('server-only', () => ({}))
vi.mock(
     'next/font/google',
     () => new Proxy({}, { get: () => () => ({ className: '', variable: '', style: {} }) }),
)
vi.mock('next/font/local', () => ({ default: () => ({ className: '', variable: '', style: {} }) }))

const { limitsNow } = await import('@/modules/core/payload')
const { PLAN_LIMITS } = await import('@/modules/core')
const { createPlanInvoice, subscriptionOf } =
     await import('@/modules/subscriptions/server/invoices')
const { quotePlan } = await import('@/modules/subscriptions/logic/billing')

const run = Date.now().toString(36)
const DAY = 24 * 60 * 60 * 1000
let payload: Payload
let owner: User
let org: Organization
let outlet: Outlet

const addOutlet = (name: string) =>
     payload.create({
          collection: 'outlets',
          data: { name, tenant: org.id },
          depth: 0,
          overrideAccess: true,
     })

let pins = 0
const addStaff = () =>
     payload.create({
          collection: 'staff-members',
          data: {
               tenant: org.id,
               outlet: outlet.id,
               name: `Staff ${++pins}`,
               role: 'waiter',
               pinDigest: `it-pin-${run}-${pins}`,
          },
          depth: 0,
          overrideAccess: true,
     })

const bookStarter = async () => {
     const now = new Date()
     const invoice = await createPlanInvoice(
          payload,
          org.id,
          quotePlan(subscriptionOf(org), { plan: 'starter', period: 'month' }, now),
          now,
     )
     expect(invoice.kind).toBe('scheduled')
     expect(invoice.status).toBe('unpaid')
     return invoice
}

const setInvoice = (invoice: PlanInvoice, data: Partial<PlanInvoice>) =>
     payload.update({
          collection: 'plan-invoices',
          id: invoice.id,
          data,
          depth: 0,
          overrideAccess: true,
     })

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `limits-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'owner',
          },
          overrideAccess: true,
     })
     org = await payload.create({
          collection: 'organizations',
          data: {
               name: `IT Limits ${run}`,
               slug: `it-limits-${run}`,
               code: `L${run}`.slice(0, 6).toUpperCase(),
               owner: owner.id,
               status: 'active',
               plan: 'growth',
               planPeriod: 'month',
               paidUntil: new Date(Date.now() + 20 * DAY).toISOString(),
          },
          depth: 0,
          overrideAccess: true,
     })
     outlet = await addOutlet('Main')
})

afterAll(async () => {
     if (!payload) return
     if (org) {
          const mine = { tenant: { equals: org.id } }
          await payload.delete({ collection: 'staff-members', where: mine, overrideAccess: true })
          await payload.delete({ collection: 'outlets', where: mine, overrideAccess: true })
          await payload.delete({ collection: 'plan-invoices', where: mine, overrideAccess: true })
          await payload.delete({ collection: 'organizations', id: org.id, overrideAccess: true })
     }
     if (owner) await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
})

describe('plan limits while a smaller plan is booked', () => {
     it('nothing booked: the plan’s own limits', async () => {
          expect(await limitsNow(payload, org)).toEqual({
               limits: PLAN_LIMITS.growth,
               booked: null,
          })
     })

     it('Starter booked: its limits apply now — no second outlet, no sixth staff member', async () => {
          const invoice = await bookStarter()
          const now = await limitsNow(payload, org)
          expect(now.limits).toEqual(PLAN_LIMITS.starter)
          expect(now.booked).toMatchObject({ plan: 'starter', limits: PLAN_LIMITS.starter })
          expect(new Date(now.booked!.from).getTime()).toBe(new Date(org.paidUntil!).getTime())

          await expect(addOutlet('Second')).rejects.toThrow(/plan booked from/)

          for (let i = 0; i < PLAN_LIMITS.starter!.staff; i++) await addStaff()
          await expect(addStaff()).rejects.toThrow('seatLimitBooked')

          // Cancelled: Growth's limits again
          await setInvoice(invoice, { status: 'void' })
          expect((await limitsNow(payload, org)).booked).toBeNull()
          const second = await addOutlet('Second')
          await addStaff()
          await payload.delete({ collection: 'outlets', id: second.id, overrideAccess: true })
     })

     it('paid already (not started yet) counts the same', async () => {
          // 6 active staff now: Starter (5) no longer fits — switch one off, then book
          const { docs } = await payload.find({
               collection: 'staff-members',
               where: { tenant: { equals: org.id } },
               limit: 1,
               depth: 0,
               overrideAccess: true,
          })
          await payload.update({
               collection: 'staff-members',
               id: docs[0]!.id,
               data: { active: false },
               overrideAccess: true,
          })
          const invoice = await bookStarter()
          await setInvoice(invoice, { status: 'paid', paidVia: 'manual', applied: false })
          expect((await limitsNow(payload, org)).booked?.plan).toBe('starter')
          await expect(addOutlet('Second')).rejects.toThrow(/plan booked from/)
          // Switching someone back on takes a seat too
          await expect(
               payload.update({
                    collection: 'staff-members',
                    id: docs[0]!.id,
                    data: { active: true },
                    overrideAccess: true,
               }),
          ).rejects.toThrow('seatLimitBooked')
          await setInvoice(invoice, { status: 'void' })
     })

     it('a bigger plan booked changes nothing', async () => {
          const now = new Date()
          const invoice = await createPlanInvoice(
               payload,
               org.id,
               quotePlan(subscriptionOf(org), { plan: 'premium', period: 'month' }, now),
               now,
          )
          expect(await limitsNow(payload, org)).toEqual({
               limits: PLAN_LIMITS.growth,
               booked: null,
          })
          await setInvoice(invoice, { status: 'void' })
     })
})
