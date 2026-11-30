/**
 * Menus with schedules (decided 2026-11-30) against real Payload + Postgres: free trial / Starter
 * get 3 menus, Growth unlimited; one default per restaurant; categories only use their own
 * restaurant's menus.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@/payload.config'
import type { Organization, User } from '@/payload-types'

const run = Date.now().toString(36)
let payload: Payload
let owner: User
let org: Organization
let other: Organization

const asOwner = () => ({ user: { ...owner, collection: 'users' as const }, overrideAccess: false })
const menuData = (name: string) => ({
     name: { en: name },
     schedule: { type: 'timed' as const, days: ['mon' as const], opens: '11:00', closes: '14:00' },
     tenant: org.id,
})
const defaults = async () =>
     (
          await payload.find({
               collection: 'menus',
               where: { tenant: { equals: org.id } },
               sort: 'sortOrder',
               depth: 0,
               overrideAccess: true,
          })
     ).docs.map((m) => [m.name.en, m.isDefault])

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `menus-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'Owner',
          },
          overrideAccess: true,
     })
     const make = (suffix: string) =>
          payload.create({
               collection: 'organizations',
               data: {
                    name: `Menus ${suffix} ${run}`,
                    slug: `menus-${suffix}-${run}`,
                    code: `M${suffix}${run}`.slice(0, 6).toUpperCase(),
                    owner: owner.id,
               },
               overrideAccess: true,
          })
     org = await make('a')
     other = await make('b')
     owner = await payload.update({
          collection: 'users',
          id: owner.id,
          data: { tenants: [{ tenant: org.id, orgRole: 'owner' }] },
          overrideAccess: true,
          depth: 0,
     })
})

afterAll(async () => {
     if (!payload) return
     for (const o of [org, other].filter(Boolean)) {
          await payload.delete({
               collection: 'categories',
               where: { tenant: { equals: o.id } },
               overrideAccess: true,
          })
          await payload.delete({
               collection: 'menus',
               where: { tenant: { equals: o.id } },
               overrideAccess: true,
          })
     }
     if (owner)
          await payload.update({
               collection: 'users',
               id: owner.id,
               data: { tenants: [] },
               overrideAccess: true,
          })
     for (const o of [org, other].filter(Boolean))
          await payload.delete({ collection: 'organizations', id: o.id, overrideAccess: true })
     if (owner) await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
})

describe('menus', () => {
     it('the first menu is the default; on the free trial a 4th menu is refused', async () => {
          for (const name of ['Breakfast', 'Lunch', 'Dinner']) {
               await payload.create({ collection: 'menus', data: menuData(name), ...asOwner() })
          }
          expect(await defaults()).toEqual([
               ['Breakfast', true],
               ['Lunch', false],
               ['Dinner', false],
          ])
          await expect(
               payload.create({ collection: 'menus', data: menuData('Late night'), ...asOwner() }),
          ).rejects.toMatchObject({ message: 'menuLimit' })
     })

     it('making another menu the default clears the old one', async () => {
          const lunch = await payload.find({
               collection: 'menus',
               where: { and: [{ tenant: { equals: org.id } }, { title: { equals: 'Lunch' } }] },
               overrideAccess: true,
          })
          const id = lunch.docs[0]?.id
          expect(id).toBeDefined()
          if (!id) return
          await payload.update({
               collection: 'menus',
               id,
               data: { isDefault: true },
               ...asOwner(),
          })
          expect(await defaults()).toEqual([
               ['Breakfast', false],
               ['Lunch', true],
               ['Dinner', false],
          ])
          // Deleting the default makes the first remaining menu the default
          await payload.delete({ collection: 'menus', id, ...asOwner() })
          expect(await defaults()).toEqual([
               ['Breakfast', true],
               ['Dinner', false],
          ])
     })

     it('on Growth there is no menu limit', async () => {
          await payload.update({
               collection: 'organizations',
               id: org.id,
               data: { plan: 'growth' },
               overrideAccess: true,
          })
          await payload.create({ collection: 'menus', data: menuData('Lunch 2'), ...asOwner() })
          await payload.create({ collection: 'menus', data: menuData('Late night'), ...asOwner() })
          expect(await defaults()).toHaveLength(4)
     })

     it('a category can’t use another restaurant’s menu', async () => {
          const foreign = await payload.create({
               collection: 'menus',
               data: { ...menuData('Foreign'), tenant: other.id },
               overrideAccess: true,
          })
          await expect(
               payload.create({
                    collection: 'categories',
                    data: { name: { en: 'Drinks' }, tenant: org.id, menus: [foreign.id] },
                    ...asOwner(),
               }),
          ).rejects.toMatchObject({
               data: {
                    errors: [expect.objectContaining({ path: 'menus', message: 'menuInvalid' })],
               },
          })
     })
})

describe('explicit membership (decided 2026-11-30)', () => {
     it('the first menu takes every category; deleting a menu does not spread its categories', async () => {
          const shop = await payload.create({
               collection: 'organizations',
               data: {
                    name: `Menus c ${run}`,
                    slug: `menus-c-${run}`,
                    code: `C${run}`.slice(0, 6).toUpperCase(),
                    owner: owner.id,
                    plan: 'growth',
               },
               overrideAccess: true,
          })
          const categoryIn = async (id: number) =>
               (
                    await payload.findByID({
                         collection: 'categories',
                         id,
                         depth: 0,
                         overrideAccess: true,
                    })
               ).menus
          try {
               const noodles = await payload.create({
                    collection: 'categories',
                    data: { name: { en: 'Noodles' }, tenant: shop.id },
                    overrideAccess: true,
               })
               // Before any menu: in no menu (the restaurant shows every category)
               expect(await categoryIn(noodles.id)).toEqual([])

               const lunch = await payload.create({
                    collection: 'menus',
                    data: { name: { en: 'Lunch' }, tenant: shop.id },
                    overrideAccess: true,
               })
               // The first menu takes it
               expect(await categoryIn(noodles.id)).toEqual([lunch.id])

               await payload.create({
                    collection: 'menus',
                    data: { name: { en: 'Dinner' }, tenant: shop.id },
                    overrideAccess: true,
               })
               // A later menu does NOT silently fill itself
               expect(await categoryIn(noodles.id)).toEqual([lunch.id])

               // Deleting Lunch leaves Noodles in no menu — not spread into Dinner
               await payload.delete({ collection: 'menus', id: lunch.id, overrideAccess: true })
               expect(await categoryIn(noodles.id)).toEqual([])
          } finally {
               await payload.delete({
                    collection: 'categories',
                    where: { tenant: { equals: shop.id } },
                    overrideAccess: true,
               })
               await payload.delete({
                    collection: 'menus',
                    where: { tenant: { equals: shop.id } },
                    overrideAccess: true,
               })
               await payload.delete({
                    collection: 'organizations',
                    id: shop.id,
                    overrideAccess: true,
               })
          }
     })
})
