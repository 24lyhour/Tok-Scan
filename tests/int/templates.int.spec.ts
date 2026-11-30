/**
 * Menu templates (decided 2026-11-30) against real Payload + Postgres: one free template on the
 * free trial / Starter, all six from Growth; only tok-scan staff change the plan.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@/payload.config'
import type { Admin, Organization, User } from '@/payload-types'

const run = Date.now().toString(36)
let payload: Payload
let owner: User
let staff: Admin
let org: Organization

const asOwner = () => ({ user: { ...owner, collection: 'users' as const }, overrideAccess: false })
const asStaff = () => ({ user: { ...staff, collection: 'admins' as const }, overrideAccess: false })
const reload = () =>
     payload.findByID({ collection: 'organizations', id: org.id, depth: 0, overrideAccess: true })

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `tpl-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'Owner',
          },
          overrideAccess: true,
     })
     staff = await payload.create({
          collection: 'admins',
          data: {
               email: `tpl-staff-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'Staff',
          },
          overrideAccess: true,
     })
     org = await payload.create({
          collection: 'organizations',
          data: {
               name: `Tpl ${run}`,
               slug: `tpl-${run}`,
               code: `T${run}`.slice(0, 6).toUpperCase(),
               owner: owner.id,
          },
          overrideAccess: true,
     })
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
     if (owner)
          await payload.update({
               collection: 'users',
               id: owner.id,
               data: { tenants: [] },
               overrideAccess: true,
          })
     if (org)
          await payload.delete({ collection: 'organizations', id: org.id, overrideAccess: true })
     if (owner) await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
     if (staff) await payload.delete({ collection: 'admins', id: staff.id, overrideAccess: true })
})

describe('menu templates and plans', () => {
     it('a new restaurant is on the free trial with the free template', async () => {
          const fresh = await reload()
          expect(fresh.plan).toBe('trial')
          expect(fresh.menuTemplate).toBe('pure-elegance')
     })

     it('on the free trial an owner can’t choose a locked template', async () => {
          await expect(
               payload.update({
                    collection: 'organizations',
                    id: org.id,
                    data: { menuTemplate: 'maison-luxe' },
                    ...asOwner(),
               }),
          ).rejects.toMatchObject({
               data: {
                    errors: [
                         expect.objectContaining({
                              path: 'menuTemplate',
                              message: 'templateLocked',
                         }),
                    ],
               },
          })
     })

     it('an owner can’t upgrade their own plan', async () => {
          await payload.update({
               collection: 'organizations',
               id: org.id,
               data: { plan: 'growth' },
               ...asOwner(),
          })
          expect((await reload()).plan).toBe('trial')
     })

     it('tok-scan staff set the plan; then the owner can choose any template', async () => {
          await payload.update({
               collection: 'organizations',
               id: org.id,
               data: { plan: 'growth' },
               ...asStaff(),
          })
          expect((await reload()).plan).toBe('growth')
          await payload.update({
               collection: 'organizations',
               id: org.id,
               data: { menuTemplate: 'maison-luxe' },
               ...asOwner(),
          })
          expect((await reload()).menuTemplate).toBe('maison-luxe')
     })

     it('tok-scan staff can set any template, whatever the plan', async () => {
          await payload.update({
               collection: 'organizations',
               id: org.id,
               data: { plan: 'trial' },
               ...asStaff(),
          })
          await payload.update({
               collection: 'organizations',
               id: org.id,
               data: { menuTemplate: 'urban-bites' },
               ...asStaff(),
          })
          expect((await reload()).menuTemplate).toBe('urban-bites')
     })
})

describe('organization profile (Settings → Restaurant profile)', () => {
     it('the owner saves social links; the database refuses a broken one', async () => {
          await payload.update({
               collection: 'organizations',
               id: org.id,
               data: { social: { instagram: '@tplbistro', facebook: 'https://facebook.com/tpl' } },
               ...asOwner(),
          })
          expect((await reload()).social?.instagram).toBe('@tplbistro')

          await expect(
               payload.update({
                    collection: 'organizations',
                    id: org.id,
                    data: { social: { tiktok: 'not a link!' } },
                    ...asOwner(),
               }),
          ).rejects.toMatchObject({
               data: {
                    errors: [
                         expect.objectContaining({
                              path: 'social.tiktok',
                              message: 'linkInvalid',
                         }),
                    ],
               },
          })
     })
})

describe('guest menu defaults (Settings → Guest menu)', () => {
     it('new restaurants: English first, Riel prices on; the owner can change both', async () => {
          const fresh = await reload()
          expect(fresh.menuLanguage).toBe('en')
          expect(fresh.menuShowKhr).toBe(true)
          await payload.update({
               collection: 'organizations',
               id: org.id,
               data: { menuLanguage: 'km', menuShowKhr: false },
               ...asOwner(),
          })
          const saved = await reload()
          expect(saved.menuLanguage).toBe('km')
          expect(saved.menuShowKhr).toBe(false)
     })
})
