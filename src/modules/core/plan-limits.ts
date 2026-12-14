import {
     APIError,
     type CollectionBeforeChangeHook,
     type Payload,
     type PayloadRequest,
} from 'payload'

import type { Organization } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import {
     isSmaller,
     limitsFor,
     PLAN_IDS,
     PLAN_LIMITS,
     type LimitedResource,
     type PlanId,
     type PlanLimits,
     stricterLimits,
} from './plans'

/** A smaller plan booked for the next period, whose limits apply already */
export type BookedLimit = { plan: PlanId; from: string; limits: PlanLimits }

/** The limits that apply now, and the booked plan that makes them smaller (else null) */
export type LimitsNow = { limits: PlanLimits | null; booked: BookedLimit | null }

const isPlanId = (plan: string): plan is PlanId => (PLAN_IDS as readonly string[]).includes(plan)

/**
 * The limits an organization must keep to NOW (the server's word, for every create): its plan's,
 * made smaller by a smaller plan booked for the next period — paid already, or booked unpaid
 * (the same invoices as subscriptions' nextPeriodOf). So nothing is added that wouldn't fit the
 * booked plan on the day it starts; cancelling the change lifts it. `plan-invoices` is read by its
 * name (the subscriptions module's collection).
 */
export async function limitsNow(
     payload: Payload,
     organization: Pick<Organization, 'id' | 'plan'>,
     req?: Partial<PayloadRequest>,
): Promise<LimitsNow> {
     const current = limitsFor(organization)
     if (organization.plan === 'trial' || !organization.plan)
          return { limits: current, booked: null }
     const { docs } = await payload.find({
          collection: 'plan-invoices',
          where: {
               tenant: { equals: organization.id },
               or: [
                    { and: [{ status: { equals: 'paid' } }, { applied: { equals: false } }] },
                    { and: [{ status: { equals: 'unpaid' } }, { kind: { equals: 'scheduled' } }] },
               ],
          },
          sort: 'periodStart',
          pagination: false,
          depth: 0,
          overrideAccess: true,
          select: { plan: true, periodStart: true, status: true, kind: true, credit: true },
          req,
     })
     let limits = current
     let booked: BookedLimit | null = null
     for (const invoice of docs) {
          // An unpaid change with credit is an upgrade's rest, not the next period
          if (invoice.status === 'unpaid' && invoice.credit && invoice.credit > 0) continue
          if (!isPlanId(invoice.plan)) continue
          const next = PLAN_LIMITS[invoice.plan]
          if (!next || !isSmaller(current, next)) continue
          limits = stricterLimits(limits, next)
          booked ??= { plan: invoice.plan, from: invoice.periodStart, limits: next }
     }
     return { limits, booked }
}

/**
 * Collection hook: refuse to create one more outlet/table than the organization may have now
 * (limitsNow: its plan's, or a smaller booked plan's; free trial: 1 outlet, 5 tables). Runs on
 * every create — forms, the Payload admin and the REST / GraphQL API — so the limit can't be
 * skipped by calling the API directly.
 */
export function enforcePlanLimit(resource: Exclude<LimitedResource, 'staff'>) {
     const hook: CollectionBeforeChangeHook = async ({ operation, data, req }) => {
          if (operation !== 'create') return data
          const tenant = relationId(data?.tenant)
          if (!tenant) return data

          const organization = await req.payload
               .findByID({
                    collection: 'organizations',
                    id: tenant,
                    depth: 0,
                    overrideAccess: true,
                    req,
               })
               .catch(() => null)
          if (!organization) return data
          const { limits, booked } = await limitsNow(req.payload, organization, req)
          if (!limits) return data

          const { totalDocs } = await req.payload.count({
               collection: resource,
               where: { tenant: { equals: tenant } },
               overrideAccess: true,
               req,
          })
          if (totalDocs >= limits[resource]) {
               throw new APIError(
                    booked
                         ? `Plan limit reached: the plan booked from ${booked.from.slice(0, 10)} allows up to ${limits[resource]} ${resource}.`
                         : `Plan limit reached: this plan allows up to ${limits[resource]} ${resource}.`,
                    403,
                    { resource, limit: limits[resource], booked: booked?.plan ?? null },
                    true,
               )
          }
          return data
     }
     return hook
}
