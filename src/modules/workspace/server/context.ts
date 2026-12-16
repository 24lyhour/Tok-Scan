import 'server-only'

import { redirect } from 'next/navigation'
import { cache } from 'react'

import { limitsFor, permissionsOf, planOf } from '@/modules/core'
import { limitsNow, type LimitsNow, orgIdsWithRole, type OrgRole } from '@/modules/core/payload'
import {
     canPrintQr,
     DEFAULT_BRAND_COLOR,
     getOnboardingContext,
     getOrgContext,
     getStaffDevice,
     goLiveRows,
     onboardingRoutes,
     requireAppSignIn,
} from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { relationId } from '@/shared/lib/payload'
import { organizationProfileOf } from '@/modules/tenancy/rules'

/**
 * Everything the signed-in app shell needs: the owner, the current organization and outlet,
 * the other organizations/outlets for the switcher, plan limits and the go-live checklist.
 * Owners who haven't finished onboarding are sent back to their step. A device in staff mode
 * (Module 12) gets its own branch and the staff member signed in with their PIN — none yet: the
 * PIN pad. Cached per request.
 */
export const getWorkspaceContext = cache(async () => {
     if (await getStaffDevice()) return staffDeviceContext()
     await requireAppSignIn()
     const ctx = await getOnboardingContext()
     const { payload, user, organization, outlet } = ctx
     if (ctx.step !== 'done' || !organization || !outlet) redirect(onboardingRoutes.resume)

     const roleIn = (orgId: number) =>
          (user.tenants?.find((t) => relationId(t.tenant) === orgId)?.orgRole ??
               'member') as OrgRole
     const count = async (collection: 'outlets' | 'tables', where: object) =>
          (await payload.count({ collection, where: where as never, overrideAccess: true }))
               .totalDocs

     // Independent lookups run together (each is a database round trip)
     const [orgDocs, outletDocs] = await Promise.all([
          payload.find({
               collection: 'organizations',
               where: { id: { in: orgIdsWithRole(user) } },
               sort: 'name',
               // depth 1: the logo's URL for the switcher
               depth: 1,
               pagination: false,
               overrideAccess: true,
          }),
          payload.find({
               collection: 'outlets',
               where: { tenant: { equals: organization.id } },
               sort: 'createdAt',
               depth: 0,
               pagination: false,
               overrideAccess: true,
          }),
     ])
     const [organizations, outlets] = await Promise.all([
          Promise.all(
               orgDocs.docs.map(async (org) => ({
                    id: org.id,
                    name: org.name,
                    color: org.brand?.primaryColor ?? DEFAULT_BRAND_COLOR,
                    logoUrl: organizationProfileOf(org).logoUrl,
                    role: roleIn(org.id),
                    // The current organization's outlets are already loaded
                    outlets:
                         org.id === organization.id
                              ? outletDocs.docs.length
                              : await count('outlets', { tenant: { equals: org.id } }),
                    current: org.id === organization.id,
               })),
          ),
          Promise.all(
               outletDocs.docs.map(async (o) => ({
                    id: o.id,
                    name: o.name,
                    // The current outlet's tables are already loaded by the onboarding context
                    tables:
                         o.id === outlet.id
                              ? ctx.tables.length
                              : await count('tables', { outlet: { equals: o.id } }),
                    current: o.id === outlet.id,
               })),
          ),
     ])

     const rows = goLiveRows(ctx)
     return {
          ...ctx,
          organization,
          outlet,
          role: roleIn(organization.id),
          organizations,
          outlets,
          // The limits that apply now: a smaller plan booked next makes them smaller already
          plan: { tier: planOf(organization), ...(await limitsNow(payload, organization)) },
          rows,
          qrUnlocked: canPrintQr(rows),
          staffMode: false,
          member: null as Awaited<ReturnType<typeof getOrgContext>>['member'],
          can: permissionsOf('admin'),
     }
})

/** A device in staff mode: this branch only, no setup checklist, the signed-in staff member */
async function staffDeviceContext() {
     const { payload, user, organization, outlet, member, can } = await getOrgContext()
     if (!member) redirect(APP_ROUTES.staffSignIn)
     const { docs: tables } = await payload.find({
          collection: 'tables',
          where: { outlet: { equals: outlet.id } },
          sort: 'number',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const rows: ReturnType<typeof goLiveRows> = []
     const role: OrgRole = 'member'
     return {
          payload,
          user,
          organization,
          outlet,
          tables,
          step: 'done' as const,
          hasMenu: true,
          hasStock: true,
          hasPayments: true,
          hasStaff: true,
          role,
          organizations: [
               {
                    id: organization.id,
                    name: organization.name,
                    color: organization.brand?.primaryColor ?? DEFAULT_BRAND_COLOR,
                    logoUrl: organizationProfileOf(organization).logoUrl,
                    role,
                    outlets: 1,
                    current: true,
               },
          ],
          outlets: [{ id: outlet.id, name: outlet.name, tables: tables.length, current: true }],
          plan: {
               tier: planOf(organization),
               limits: limitsFor(organization),
               booked: null as LimitsNow['booked'],
          },
          rows,
          qrUnlocked: false,
          staffMode: true,
          member,
          can,
     }
}

export type WorkspaceContext = Awaited<ReturnType<typeof getWorkspaceContext>>
