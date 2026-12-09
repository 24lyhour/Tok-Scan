/**
 * The demo restaurant the guide pictures are taken in: a Khmer restaurant with three branches,
 * tables, staff with PINs, ABA PayWay (the dev server's fake bank), the full demo menu (with
 * photos) and a week of orders — so every screen looks like a real, busy restaurant.
 * LOCAL databases only (the seeds refuse anything else). Each run starts again from nothing.
 */
import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'

import { getPayload } from 'payload'

import config from '../../src/payload.config'
import { removeOwner } from '../helpers/test-owner'

export const demoOwner = {
     email: 'guide-demo@test.tok-scan.local',
     password: 'guide-demo-password-123',
     name: 'Sophea',
}
export const demoRestaurant = { name: 'Mekong Kitchen', slug: 'mekong-kitchen-demo', code: 'MKG' }
export const BRANCHES = ['Riverside', 'BKK1', 'Siem Reap'] as const
/** The guest menu's table (its QR key) */
export const DEMO_TABLE = { label: 'T03', qrKey: 'demokey03' }

/** The same digest as src/modules/staff/server/pin.ts (server-only, so not importable here) */
const pinDigest = (secret: string, outletId: number, pin: string) =>
     createHmac('sha256', secret).update(`staff-pin:${outletId}:${pin}`).digest('hex')

const STAFF = [
     { name: 'Sokha', role: 'manager', pin: '1111' },
     { name: 'Dara', role: 'cashier', pin: '2222' },
     { name: 'Vanna', role: 'waiter', pin: '3333' },
     { name: 'Sreypov', role: 'kitchen', pin: '4444' },
     { name: 'Rithy', role: 'waiter', pin: '5555' },
] as const

/** Runs one of the project's seed scripts for the demo restaurant */
function seed(script: 'seed:demo' | 'seed:menu', env: Record<string, string> = {}) {
     execFileSync('yarn', ['-s', script], {
          env: { ...process.env, SEED_ORG: demoRestaurant.slug, ...env },
          stdio: 'inherit',
     })
}

export async function createDemoRestaurant(): Promise<{ orgId: number; outletIds: number[] }> {
     await removeOwner(demoOwner.email)
     const payload = await getPayload({ config: await config })
     const owner = await payload.create({
          collection: 'users',
          data: demoOwner,
          overrideAccess: true,
     })
     const org = await payload.create({
          collection: 'organizations',
          data: {
               ...demoRestaurant,
               owner: owner.id,
               status: 'active',
               plan: 'chain',
               businessType: 'restaurant',
               onboarding: { step: 'done' },
               guestPayments: { khqr: true, card: true, cash: true, aba: true },
               posPayments: { khqr: true, card: true, cash: true },
          },
          overrideAccess: true,
     })
     await payload.update({
          collection: 'users',
          id: owner.id,
          data: { tenants: [{ tenant: org.id, orgRole: 'owner' }] },
          overrideAccess: true,
     })

     const addBranch = async (name: string, keyPrefix: string) => {
          const outlet = await payload.create({
               collection: 'outlets',
               data: { name, tenant: org.id },
               overrideAccess: true,
          })
          for (let n = 1; n <= 8; n++) {
               const two = String(n).padStart(2, '0')
               await payload.create({
                    collection: 'tables',
                    data: {
                         tenant: org.id,
                         outlet: outlet.id,
                         number: n,
                         label: `T${two}`,
                         qrKey: `${keyPrefix}${two}`,
                    },
                    overrideAccess: true,
               })
          }
          return outlet.id
     }
     const main = await addBranch(BRANCHES[0], 'demokey')

     // ABA PayWay on (the dev server's fake bank answers instead of ABA)
     await payload.create({
          collection: 'payment-methods',
          data: {
               tenant: org.id,
               provider: 'aba_payway',
               merchantId: 'ec000002',
               apiKey: 'test-api-key',
               sandbox: true,
               active: true,
          },
          overrideAccess: true,
     })

     for (const s of STAFF) {
          await payload.create({
               collection: 'staff-members',
               data: {
                    tenant: org.id,
                    outlet: main,
                    name: s.name,
                    role: s.role,
                    active: true,
                    pinDigest: pinDigest(payload.secret, main, s.pin),
               },
               overrideAccess: true,
          })
     }

     // The photo dishes and a week of orders first (it adds its dishes to an empty menu), then the
     // full menu around them. Only then the other branches: the orders stay in the first one.
     seed('seed:demo', { SEED_FRESH: '1' })
     seed('seed:menu')
     const outletIds = [main]
     for (const [i, name] of BRANCHES.slice(1).entries()) {
          outletIds.push(await addBranch(name, `demo${i + 2}key`))
     }
     return { orgId: org.id, outletIds }
}
