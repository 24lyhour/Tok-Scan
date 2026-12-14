import { type CollectionBeforeOperationHook, Forbidden, type Payload } from 'payload'

import type { Organization } from '@/payload-types'

import { isSuperAdmin, orgIdsWithRole } from './access'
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

/** Is any of these restaurants locked now (planLockNow)? */
export async function anyPlanLocked(payload: Payload, organizationIds: number[], now = new Date()) {
     if (!organizationIds.length) return false
     const { docs } = await payload.find({
          collection: 'organizations',
          where: { id: { in: organizationIds } },
          limit: organizationIds.length,
          depth: 0,
          overrideAccess: true,
          select: { plan: true, paidUntil: true, trialEndsAt: true },
     })
     for (const org of docs) {
          if ((await planLockNow(payload, org, now))?.kind === 'locked') return true
     }
     return false
}

const WRITES = new Set(['create', 'update', 'delete'])

/**
 * beforeOperation on every tenant-scoped collection: a restaurant account (`users`) whose plan is
 * locked can't change anything through Payload's REST / GraphQL API. tok-scan's own screens never
 * write through it (server actions do, refused by tenancy `getWritableOrgContext`), so this only
 * closes the direct way in. Server code (the local API: daily job, ABA callbacks, Plan & billing)
 * is never stopped here; tok-scan staff (`admins`) neither.
 */
export const refuseLockedApiWrites: CollectionBeforeOperationHook = async ({
     args,
     operation,
     req,
}) => {
     if (req.payloadAPI === 'local' || !WRITES.has(operation)) return args
     const user = req.user as Parameters<typeof orgIdsWithRole>[0]
     if (!user || isSuperAdmin(user)) return args
     if (await anyPlanLocked(req.payload, orgIdsWithRole(user))) throw new Forbidden(req.t)
     return args
}
