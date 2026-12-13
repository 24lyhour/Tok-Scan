/**
 * Available in (decided 2026-12-13) against real Payload + Postgres: one menu / stock list, each
 * category, dish and stock item ticks its outlets. Restaurant A has outlets Main and Riverside;
 * restaurant B one outlet. Creates its own data with a unique suffix and removes it afterwards.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import type { Organization, Outlet, User } from '@/payload-types'

// Server modules guard themselves with `import 'server-only'` (Next.js); a test runs them directly
vi.mock('server-only', () => ({}))

const { addOutletTo } = await import('@/modules/core/payload')
const { loadGuestMenu } = await import('@/modules/catalog/server/guest-menu')

const run = Date.now().toString(36)
let payload: Payload
let orgA: Organization, orgB: Organization
let main: Outlet, riverside: Outlet, outletB: Outlet
let owner: User

const ids = (list: unknown) =>
     ((list as (number | { id: number })[] | null) ?? [])
          .map((o) => (typeof o === 'number' ? o : o.id))
          .sort((a, b) => a - b)

async function makeOrg(key: string) {
     return payload.create({
          collection: 'organizations',
          data: {
               name: `Avail ${key} ${run}`,
               slug: `avail-${key}-${run}`,
               code: `V${key}${run}`.slice(0, 6).toUpperCase(),
               plan: 'premium',
               status: 'active',
               owner: owner.id,
          },
          overrideAccess: true,
     })
}
const makeOutlet = (org: Organization, name: string) =>
     payload.create({
          collection: 'outlets',
          data: { tenant: org.id, name },
          overrideAccess: true,
     })

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `avail-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'Available in owner',
          },
          overrideAccess: true,
     })
     ;[orgA, orgB] = await Promise.all([makeOrg('a'), makeOrg('b')])
     main = await makeOutlet(orgA, 'Main')
     riverside = await makeOutlet(orgA, 'Riverside')
     outletB = await makeOutlet(orgB, 'Only')
})

afterAll(async () => {
     if (!payload) return
     const orgs = [orgA, orgB].filter(Boolean).map((o) => o.id)
     const where = { tenant: { in: orgs } }
     await payload.delete({ collection: 'products', where, overrideAccess: true })
     await payload.delete({ collection: 'categories', where, overrideAccess: true })
     await payload.delete({ collection: 'stock-items', where, overrideAccess: true })
     await payload.delete({ collection: 'outlets', where, overrideAccess: true })
     await payload.delete({
          collection: 'organizations',
          where: { id: { in: orgs } },
          overrideAccess: true,
     })
     if (owner) await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
})

describe('Available in', () => {
     it('an item created without outlets (admin, API, scripts) is in every outlet', async () => {
          const category = await payload.create({
               collection: 'categories',
               data: { tenant: orgA.id, name: { en: 'Drinks' } },
               overrideAccess: true,
          })
          expect(ids(category.outlets)).toEqual([main.id, riverside.id].sort((a, b) => a - b))
     })

     it('refuses an outlet of another restaurant', async () => {
          await expect(
               payload.create({
                    collection: 'stock-items',
                    data: {
                         tenant: orgA.id,
                         name: { en: 'Rice' },
                         baseUnit: 'g',
                         buyFactor: 1,
                         averageCost: 0,
                         outlets: [outletB.id],
                    },
                    overrideAccess: true,
               }),
          ).rejects.toThrow()
     })

     it('the guest menu / POS of an outlet shows only what it has — the dish AND its category', async () => {
          const both = await payload.create({
               collection: 'categories',
               data: { tenant: orgA.id, name: { en: 'Noodles' }, outlets: [main.id, riverside.id] },
               overrideAccess: true,
          })
          const mainOnly = await payload.create({
               collection: 'categories',
               data: { tenant: orgA.id, name: { en: 'Grill' }, outlets: [main.id] },
               overrideAccess: true,
          })
          const dish = (name: string, category: number, outlets: number[]) =>
               payload.create({
                    collection: 'products',
                    data: {
                         tenant: orgA.id,
                         category,
                         name: { en: name },
                         price: 5,
                         status: 'active',
                         outlets,
                    },
                    overrideAccess: true,
               })
          await dish('Kuy Teav', both.id, [main.id, riverside.id])
          await dish('Riverside Laksa', both.id, [riverside.id])
          // Ticked for Riverside, but its category isn't there: not on Riverside's menu
          await dish('Lok Lak', mainOnly.id, [main.id, riverside.id])

          const names = async (outlet: number) =>
               (await loadGuestMenu(payload, orgA.id, null, outlet))
                    .flatMap((c) => c.dishes.map((d) => d.name.en))
                    .sort()
          expect(await names(main.id)).toEqual(['Kuy Teav', 'Lok Lak'])
          expect(await names(riverside.id)).toEqual(['Kuy Teav', 'Riverside Laksa'])
     })

     it('Create outlet ticks a new outlet on many items at once — never twice, never another restaurant’s', async () => {
          const extra = await makeOutlet(orgA, 'BKK1')
          const item = await payload.create({
               collection: 'stock-items',
               data: {
                    tenant: orgA.id,
                    name: { en: 'Coffee beans' },
                    baseUnit: 'g',
                    buyFactor: 1,
                    averageCost: 0,
                    outlets: [main.id],
               },
               overrideAccess: true,
          })
          const itemB = await payload.create({
               collection: 'stock-items',
               data: {
                    tenant: orgB.id,
                    name: { en: 'Tea' },
                    baseUnit: 'g',
                    buyFactor: 1,
                    averageCost: 0,
               },
               overrideAccess: true,
          })
          const input = {
               collection: 'stock-items' as const,
               organizationId: orgA.id,
               outletId: extra.id,
               ids: [item.id, itemB.id],
          }
          expect(await addOutletTo(payload, undefined, input)).toBe(1)
          expect(await addOutletTo(payload, undefined, input)).toBe(0)

          const after = await payload.findByID({
               collection: 'stock-items',
               id: item.id,
               depth: 0,
               overrideAccess: true,
          })
          expect(ids(after.outlets)).toEqual([main.id, extra.id].sort((a, b) => a - b))
          const untouched = await payload.findByID({
               collection: 'stock-items',
               id: itemB.id,
               depth: 0,
               overrideAccess: true,
          })
          expect(ids(untouched.outlets)).toEqual([outletB.id])
     })
})
