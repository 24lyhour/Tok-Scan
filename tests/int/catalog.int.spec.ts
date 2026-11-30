/**
 * Menu data (Module 8) against real Payload + Postgres: categories and dishes stay inside their
 * restaurant, only owners/admins change them, and the menu rules hold.
 *   Restaurant A: ownerA (owner), memberA (member)   ·   Restaurant B: ownerB (owner)
 * Creates its own data with a unique suffix and removes it afterwards.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@/payload.config'
import type { Category, Organization, Product, User } from '@/payload-types'

const run = Date.now().toString(36)
let payload: Payload
let orgA: Organization, orgB: Organization
let ownerA: User, memberA: User, ownerB: User
let categoryA: Category, categoryB: Category, dishA: Product

const DENIED = /not allowed|not found/i

/** Local API call made AS this owner, with access rules on */
const as = (user: User) => ({
     user: { ...user, collection: 'users' as const },
     overrideAccess: false,
})

async function makeUser(name: string) {
     return payload.create({
          collection: 'users',
          data: {
               email: `${name}-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name,
          },
          overrideAccess: true,
     })
}
async function makeOrg(key: string, owner: User, role: 'owner' | 'member', ...members: User[]) {
     const org = await payload.create({
          collection: 'organizations',
          data: {
               name: `Menu ${key} ${run}`,
               slug: `menu-${key}-${run}`,
               code: `M${key}${run}`.slice(0, 6).toUpperCase(),
               owner: owner.id,
          },
          overrideAccess: true,
     })
     const memberships = [
          { user: owner, orgRole: 'owner' as const },
          ...members.map((user) => ({ user, orgRole: role })),
     ]
     for (const { user, orgRole } of memberships) {
          await payload.update({
               collection: 'users',
               id: user.id,
               data: { tenants: [{ tenant: org.id, orgRole }] },
               overrideAccess: true,
          })
     }
     return org
}
const fresh = (user: User) =>
     payload.findByID({ collection: 'users', id: user.id, depth: 0, overrideAccess: true })

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     ;[ownerA, memberA, ownerB] = await Promise.all([
          makeUser('menu-owner-a'),
          makeUser('menu-member-a'),
          makeUser('menu-owner-b'),
     ])
     orgA = await makeOrg('a', ownerA, 'member', memberA)
     orgB = await makeOrg('b', ownerB, 'member')
     ;[ownerA, memberA, ownerB] = await Promise.all([fresh(ownerA), fresh(memberA), fresh(ownerB)])

     categoryA = await payload.create({
          collection: 'categories',
          data: { tenant: orgA.id, name: { en: 'Khmer Classics', km: 'ម្ហូបខ្មែរ' } },
          ...as(ownerA),
     })
     categoryB = await payload.create({
          collection: 'categories',
          data: { tenant: orgB.id, name: { en: 'Coffee' } },
          ...as(ownerB),
     })
})

afterAll(async () => {
     if (!payload) return
     const orgs = [orgA, orgB].filter(Boolean).map((o) => o.id)
     await payload.delete({
          collection: 'products',
          where: { tenant: { in: orgs } },
          overrideAccess: true,
     })
     await payload.delete({
          collection: 'categories',
          where: { tenant: { in: orgs } },
          overrideAccess: true,
     })
     const users = [ownerA, memberA, ownerB].filter(Boolean)
     for (const u of users) {
          await payload.update({
               collection: 'users',
               id: u.id,
               data: { tenants: [] },
               overrideAccess: true,
          })
     }
     await payload.delete({
          collection: 'organizations',
          where: { id: { in: orgs } },
          overrideAccess: true,
     })
     await payload.delete({
          collection: 'users',
          where: { id: { in: users.map((u) => u.id) } },
          overrideAccess: true,
     })
})

describe('menu: owners build it', () => {
     it('an owner adds a dish with option groups; prices are kept to the cent', async () => {
          dishA = await payload.create({
               collection: 'products',
               data: {
                    tenant: orgA.id,
                    category: categoryA.id,
                    name: { en: 'Fish Amok', km: 'អាម៉ុកត្រី' },
                    price: 6.499,
                    status: 'active',
                    optionGroups: [
                         {
                              name: { en: 'Portion' },
                              type: 'single',
                              required: true,
                              choices: [
                                   { name: { en: 'Regular' }, priceDelta: 0 },
                                   { name: { en: 'Large' }, priceDelta: 1.5 },
                              ],
                         },
                         {
                              name: { en: 'Add-ons' },
                              type: 'multiple',
                              choices: [{ name: { en: 'Extra jasmine rice' }, priceDelta: 0.5 }],
                         },
                    ],
               },
               ...as(ownerA),
          })
          expect(dishA.price).toBe(6.5)
          expect(dishA.status).toBe('active')
          expect(dishA.available).toBe(true)
          expect(dishA.optionGroups).toHaveLength(2)
          expect(dishA.optionGroups?.[0]?.choices?.[1]?.priceDelta).toBe(1.5)
     })

     it('new categories and dishes go to the end of the list', async () => {
          const second = await payload.create({
               collection: 'categories',
               data: { tenant: orgA.id, name: { en: 'Drinks' } },
               ...as(ownerA),
          })
          expect(second.sortOrder).toBe((categoryA.sortOrder ?? 0) + 1)
          await payload.delete({ collection: 'categories', id: second.id, overrideAccess: true })
     })
})

describe('menu: restaurants are isolated', () => {
     it('another restaurant can’t see the menu', async () => {
          const { docs } = await payload.find({ collection: 'products', ...as(ownerB), depth: 0 })
          expect(docs.map((d) => d.id)).not.toContain(dishA.id)
          const cats = await payload.find({ collection: 'categories', ...as(ownerB), depth: 0 })
          expect(cats.docs.map((c) => c.id)).not.toContain(categoryA.id)
     })

     it('another restaurant can’t change it', async () => {
          await expect(
               payload.update({
                    collection: 'products',
                    id: dishA.id,
                    data: { price: 1 },
                    ...as(ownerB),
               }),
          ).rejects.toThrow(DENIED)
     })

     it('a dish can’t use another restaurant’s category', async () => {
          await expect(
               payload.create({
                    collection: 'products',
                    data: {
                         tenant: orgA.id,
                         category: categoryB.id,
                         name: { en: 'Sneaky' },
                         status: 'active',
                         price: 1,
                    },
                    ...as(ownerA),
               }),
          ).rejects.toMatchObject({
               data: {
                    errors: [
                         expect.objectContaining({ path: 'category', message: 'categoryInvalid' }),
                    ],
               },
          })
     })
})

describe('menu: roles inside a restaurant', () => {
     it('a member reads the menu but can’t change it', async () => {
          const { docs } = await payload.find({ collection: 'products', ...as(memberA), depth: 0 })
          expect(docs.map((d) => d.id)).toContain(dishA.id)
          await expect(
               payload.update({
                    collection: 'products',
                    id: dishA.id,
                    data: { available: false },
                    ...as(memberA),
               }),
          ).rejects.toThrow(DENIED)
          await expect(
               payload.create({
                    collection: 'categories',
                    data: { tenant: orgA.id, name: { en: 'Nope' } },
                    ...as(memberA),
               }),
          ).rejects.toThrow()
     })
})

describe('menu: rules', () => {
     it('a category that still has dishes can’t be deleted', async () => {
          await expect(
               payload.delete({ collection: 'categories', id: categoryA.id, ...as(ownerA) }),
          ).rejects.toThrow('categoryInUse')
     })

     it('option choices can’t make a dish cheaper', async () => {
          await expect(
               payload.update({
                    collection: 'products',
                    id: dishA.id,
                    data: {
                         optionGroups: [
                              {
                                   name: { en: 'Discount' },
                                   type: 'single',
                                   choices: [{ name: { en: 'x' }, priceDelta: -2 }],
                              },
                         ],
                    },
                    ...as(ownerA),
               }),
          ).rejects.toThrow()
     })
})
