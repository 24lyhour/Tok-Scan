import type { Payload } from 'payload'

import type { Organization } from '@/payload-types'

import { type PlanLock, planLockOf, planOf } from './plans'

/**
 * planLockOf, for the server: a restaurant whose period ended but whose NEXT period is already
 * paid (a booked change: it switches when the daily job runs, or Plan & billing is opened) is
 * still paid — never shown as ended, never locked. Read-only; asks the database only when the
 * plan looks ended. `plan-invoices` is read by its name (the subscriptions module's collection).
 */
export async function planLockNow(
     payload: Payload,
     organization: Pick<Organization, 'id' | 'plan' | 'paidUntil' | 'trialEndsAt'>,
     now = new Date(),
): Promise<PlanLock | null> {
     const lock = planLockOf(organization, now)
     if (!lock || planOf(organization) === 'trial') return lock
     const { docs } = await payload.find({
          collection: 'plan-invoices',
          where: {
               tenant: { equals: organization.id },
               status: { equals: 'paid' },
               applied: { equals: false },
               periodStart: { less_than_equal: now.toISOString() },
          },
          sort: '-periodEnd',
          limit: 1,
          depth: 0,
          overrideAccess: true,
          select: { periodEnd: true },
     })
     const paidThrough = docs[0]?.periodEnd
     return paidThrough ? planLockOf({ ...organization, paidUntil: paidThrough }, now) : lock
}
