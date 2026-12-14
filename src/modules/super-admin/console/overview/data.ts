import 'server-only'

import type { Payload } from 'payload'

import { planOf } from '@/modules/core'
import { addDays, organizationProfileOf } from '@/modules/tenancy/rules'
import type { Organization, User } from '@/payload-types'
import { dayAtRestaurant, startOfRestaurantDay } from '@/shared/lib/time'

import {
     OVERVIEW_LIST,
     planMix,
     SIGNUP_WEEKS,
     signupsByWeek,
     topByGmv,
     TRIAL_SOON_DAYS,
     AUTO_RENEW_PROBLEM_DAYS,
} from '../logic/overview'
import { daysSince, loadPlatformKpis } from '../server/platform'

const DAY = 24 * 60 * 60 * 1000

/** A restaurant as the Overview lists show it */
const brief = (o: Organization) => ({
     id: o.id,
     name: o.name,
     color: o.brand?.primaryColor ?? null,
     logoUrl: organizationProfileOf(o).logoUrl,
     plan: planOf(o),
     ownerEmail: typeof o.owner === 'object' && o.owner ? (o.owner as User).email : null,
})

/**
 * Console Overview (the console's home): the KPI cards, GMV per day, what needs the team's
 * attention, the top restaurants, plans and sign-ups. Super-admin only — after getConsoleContext().
 */
export async function loadOverview(payload: Payload) {
     const today = dayAtRestaurant()
     const now = Date.now()
     const signupsFrom = startOfRestaurantDay(addDays(today, -SIGNUP_WEEKS * 7 + 1))

     const [platform, pending, trials, plans, signups, autopay] = await Promise.all([
          loadPlatformKpis(payload),
          // Waiting longest first
          payload.find({
               collection: 'organizations',
               where: { status: { equals: 'pending_approval' } },
               sort: 'createdAt',
               limit: OVERVIEW_LIST,
               depth: 1,
               overrideAccess: true,
          }),
          // Trials that ended, or end within the week (soonest first)
          payload.find({
               collection: 'organizations',
               where: {
                    and: [
                         { status: { equals: 'trial' } },
                         {
                              trialEndsAt: {
                                   less_than_equal: new Date(
                                        now + TRIAL_SOON_DAYS * DAY,
                                   ).toISOString(),
                              },
                         },
                    ],
               },
               sort: 'trialEndsAt',
               limit: OVERVIEW_LIST,
               depth: 1,
               overrideAccess: true,
          }),
          payload.find({
               collection: 'organizations',
               where: { status: { not_equals: 'closed' } },
               pagination: false,
               depth: 0,
               select: { plan: true },
               overrideAccess: true,
          }),
          payload.find({
               collection: 'organizations',
               where: { createdAt: { greater_than_equal: signupsFrom.toISOString() } },
               pagination: false,
               depth: 0,
               select: { createdAt: true },
               overrideAccess: true,
          }),
          // Auto-renew that needs a look: declined (or held) tries while on, or stopped after
          // declines lately — the same the daily job emails staff about (subscriptions)
          payload.find({
               collection: 'plan-autopay',
               where: {
                    or: [
                         {
                              and: [
                                   { status: { equals: 'active' } },
                                   { failures: { greater_than: 0 } },
                              ],
                         },
                         {
                              and: [
                                   { status: { equals: 'failed' } },
                                   {
                                        updatedAt: {
                                             greater_than_equal: new Date(
                                                  now - AUTO_RENEW_PROBLEM_DAYS * DAY,
                                             ).toISOString(),
                                        },
                                   },
                              ],
                         },
                    ],
               },
               sort: '-updatedAt',
               limit: OVERVIEW_LIST,
               // 2: the restaurant, and its logo for the avatar
               depth: 2,
               overrideAccess: true,
          }),
     ])

     const top = topByGmv(platform.gmv.byOrg)
     const topDocs = top.length
          ? await payload.find({
                 collection: 'organizations',
                 where: { id: { in: top.map((t) => t.org) } },
                 pagination: false,
                 // 1: the logo (a media upload) for the avatar
                 depth: 1,
                 overrideAccess: true,
            })
          : { docs: [] }
     const topById = new Map(topDocs.docs.map((o) => [o.id, o]))

     return {
          kpis: platform.kpis,
          gmvByDay: platform.gmv.byDay,
          gmvBills: platform.gmv.bills,
          pending: pending.docs.map((o) => ({
               ...brief(o),
               waitingDays: daysSince(o.createdAt) ?? 0,
          })),
          pendingMore: Math.max(0, pending.totalDocs - pending.docs.length),
          trials: trials.docs.map((o) => ({
               ...brief(o),
               trialEndsAt: o.trialEndsAt!,
               ended: new Date(o.trialEndsAt!).getTime() <= now,
          })),
          autoRenew: autopay.docs.flatMap((a) =>
               typeof a.tenant === 'object' && a.tenant
                    ? [
                           {
                                ...brief(a.tenant),
                                stopped: a.status === 'failed',
                                failures: a.failures ?? 0,
                                lastError: a.lastError ?? null,
                           },
                      ]
                    : [],
          ),
          top: top.flatMap((t) => {
               const org = topById.get(t.org)
               return org ? [{ ...brief(org), gmv: t.gmv, bills: t.bills }] : []
          }),
          plans: planMix(plans.docs.map((o) => planOf(o))),
          signups: signupsByWeek(
               signups.docs.map((o) => dayAtRestaurant(new Date(o.createdAt))),
               today,
          ),
     }
}

export type OverviewData = Awaited<ReturnType<typeof loadOverview>>
