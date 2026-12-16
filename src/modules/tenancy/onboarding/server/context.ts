import 'server-only'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Where } from 'payload'
import { cache } from 'react'

import { permissionsOf, type Permissions, type StaffRole } from '@/modules/core'
import {
     availableIn,
     limitsNow,
     MANAGER_ROLES,
     orgIdsWithRole,
     planLockNow,
} from '@/modules/core/payload'
import { TABLE_LIMITS } from '@/modules/tables/rules'
import type { Organization, Outlet, Table, User } from '@/payload-types'
import { APP_ROUTES, CONSOLE_ROUTES } from '@/shared/config/app-routes'
import { getServerURL } from '@/shared/config/server-url'

import { authRoutes } from '../../auth/routes'
import { getCurrentUser } from '../../auth/server/current-user'
import { readSignedInStaffId, readStaffDevice, type StaffDevice } from '../../auth/server/device'
import { ONBOARDING_STEPS, type OnboardingStep } from '../../collections/organizations/constants'
import { ACTIVE_OUTLET_COOKIE, pickActiveOutlet } from '../../collections/outlets/active'
import { relationId } from '@/shared/lib/payload'
import { onboardingRoutes, STEP_PATHS } from '../routes'

const stepIndex = (step: OnboardingStep) => ONBOARDING_STEPS.indexOf(step)

/**
 * Everything an onboarding page or action needs: the signed-in owner, their organization, the
 * outlet they work in (the switcher's choice, else the first — onboarding has only that one) and
 * its tables, and how far they got. Redirects to sign-up when signed out, and
 * tok-scan staff (`admins`) to the console — they never onboard. Cached per request.
 */
export const getOnboardingContext = cache(async () => {
     const { payload, user, staff } = await getCurrentUser()
     // tok-scan staff (the `admins` table) never onboard: they work in the console. A device in
     // staff mode is NOT the owner: owner-only pages and actions (onboarding, setup) send it to the
     // staff app instead (Module 12 — see getOrgContext)
     if (!user) {
          if (staff) redirect(CONSOLE_ROUTES.home)
          redirect((await getStaffDevice()) ? APP_ROUTES.myShift : onboardingRoutes.signup)
     }

     // The owner's organization = their first membership with orgRole "owner"
     const orgId = relationId(user.tenants?.find((t) => t.orgRole === 'owner')?.tenant)
     // Every app page waits on this: the organization, its outlets and the ABA PayWay check need
     // only the id, so they are asked together (one database round trip, not three)
     const [found, activeOutlet, activePayments] = orgId
          ? await Promise.all([
                 payload
                      .findByID({
                           collection: 'organizations',
                           id: orgId,
                           depth: 1,
                           overrideAccess: true,
                      })
                      .catch(() => null),
                 // The outlet chosen in the switcher (`tok-outlet`), else the first (a plan has 1–5)
                 Promise.all([
                      payload.find({
                           collection: 'outlets',
                           where: { tenant: { equals: orgId } },
                           sort: 'createdAt',
                           pagination: false,
                           depth: 0,
                           overrideAccess: true,
                      }),
                      cookies(),
                 ]).then(([r, jar]) =>
                      pickActiveOutlet(r.docs, jar.get(ACTIVE_OUTLET_COOKIE)?.value),
                 ),
                 // "Connect KHQR / ABA PayWay": the restaurant's own PayWay account, switched on
                 // (Settings → Payments, Module 4). One account for every outlet.
                 payload
                      .count({
                           collection: 'payment-methods',
                           where: { tenant: { equals: orgId }, active: { equals: true } },
                           overrideAccess: true,
                      })
                      .then((r) => r.totalDocs),
            ])
          : [null, null, 0]
     const organization: Organization | null = found
     const outlet: Outlet | null = organization ? activeOutlet : null
     const hasPayments = organization ? activePayments > 0 : false

     // The rest of the checklist is for the outlet chosen in the switcher: a second branch shows
     // its own progress. Asked together with its tables (one round trip).
     const count = (collection: 'products' | 'stock-items' | 'staff-members', where: Where) =>
          payload.count({ collection, where, overrideAccess: true }).then((r) => r.totalDocs)
     const [tables, dishes, stockItems, staffMembers] = outlet
          ? await Promise.all([
                 payload
                      .find({
                           collection: 'tables',
                           where: { outlet: { equals: outlet.id } },
                           sort: 'number',
                           pagination: false,
                           depth: 0,
                           overrideAccess: true,
                      })
                      .then((r) => r.docs),
                 // "Add menu items": a dish on this outlet's guest menu (Module 8, Available in)
                 count('products', {
                      and: [{ status: { equals: 'active' } }, availableIn(outlet.id)],
                 }),
                 // "Set up stock": a stock item this outlet keeps (inventory, Available in)
                 count('stock-items', {
                      and: [{ status: { equals: 'active' } }, availableIn(outlet.id)],
                 }),
                 // "Invite staff": an active staff member of this outlet (Module 12)
                 count('staff-members', {
                      outlet: { equals: outlet.id },
                      active: { equals: true },
                 }),
            ])
          : [[] as Table[], 0, 0, 0]
     const hasMenu = dishes > 0
     const hasStock = stockItems > 0
     const hasStaff = staffMembers > 0

     /** The furthest step this owner may open */
     const step: OnboardingStep = organization
          ? (organization.onboarding?.step ?? 'outlet')
          : 'organization'

     return {
          payload,
          user,
          organization,
          outlet,
          tables,
          step,
          hasMenu,
          hasStock,
          hasPayments,
          hasStaff,
     }
})

export type OnboardingContext = Awaited<ReturnType<typeof getOnboardingContext>>

/** This device in staff mode (Module 12), checked against the database; null = a normal browser */
export const getStaffDevice = cache(async (): Promise<StaffDevice | null> => {
     const { payload, user, staff } = await getCurrentUser()
     // Signed in with a password = the owner's own browser, whatever cookies are left
     return user || staff ? null : readStaffDevice(payload)
})

/** The staff member signed in with their PIN on this device: active, of this branch */
export type SignedInStaff = { id: number; name: string; role: StaffRole }

/**
 * App pages (after onboarding), signed out with no staff device — a bookmark, the installed app
 * (Play / Microsoft Store, opening /pos), an expired session: someone coming back, so Log in.
 * Onboarding pages still send signed-out visitors to sign-up (decided 2026-12-16).
 */
export async function requireAppSignIn() {
     if (await getStaffDevice()) return
     const { user, staff } = await getCurrentUser()
     if (!user && !staff) redirect(authRoutes.login)
}

/**
 * For app pages AFTER onboarding (menu, orders, reports…): the organization and outlet, who is
 * working and what they may do (`can`, guide p.17 matrix):
 * - the owner, signed in with their password → Admin, everything (`member` null);
 * - a device in staff mode → the branch of its pass, and the staff member signed in with their
 *   PIN (`member`, their role's permissions) — or nobody yet (`member` null, no permissions).
 * `canEdit` (change the menu, menu design…) = `can.editMenu`; `canSetUp` (Settings, Tables, QR
 * codes) = the owner in their own browser only, never a staff device. `user` is the
 * owner in both cases: Payload reads run with the owner's access rules, after these checks.
 * Cached per request.
 */
export const getOrgContext = cache(async () => {
     const device = await getStaffDevice()
     if (device) return deviceContext(device)
     await requireAppSignIn()

     const { payload, user, organization, outlet } = await getOnboardingContext()
     if (!organization || !outlet) redirect(onboardingRoutes.resume)
     const admin = orgIdsWithRole(user, MANAGER_ROLES).includes(organization.id)
     const can: Permissions = permissionsOf(admin ? 'admin' : null)
     return {
          payload,
          user,
          organization,
          outlet,
          canEdit: can.editMenu,
          /** The owner / an admin in their own browser: Settings, Tables, QR codes */
          canSetUp: can.manageStaff,
          can,
          /** In staff mode (a shared device): true */
          staffMode: false,
          member: null as SignedInStaff | null,
     }
})

async function deviceContext(device: StaffDevice) {
     const { payload } = await getCurrentUser()
     const user: User = device.owner
     const [organization, outlet, staffId] = await Promise.all([
          payload.findByID({
               collection: 'organizations',
               id: device.organizationId,
               depth: 1,
               overrideAccess: true,
          }),
          payload.findByID({
               collection: 'outlets',
               id: device.outletId,
               depth: 0,
               overrideAccess: true,
          }),
          readSignedInStaffId(payload, device),
     ])
     const doc = staffId
          ? await payload
                 .findByID({
                      collection: 'staff-members',
                      id: staffId,
                      depth: 0,
                      overrideAccess: true,
                 })
                 .catch(() => null)
          : null
     // Switched off, moved to another branch or deleted since they signed in: nobody
     const member: SignedInStaff | null =
          doc && doc.active !== false && relationId(doc.outlet) === device.outletId
               ? { id: doc.id, name: doc.name, role: doc.role }
               : null
     const can = permissionsOf(member?.role ?? null)
     return {
          payload,
          user,
          organization,
          outlet,
          canEdit: can.editMenu,
          canSetUp: false,
          can,
          staffMode: true,
          member,
     }
}

export type OrgContext = Awaited<ReturnType<typeof getOrgContext>>

/**
 * getOrgContext for server ACTIONS (anything that changes data): refused once the restaurant's
 * plan is locked (ended past its grace, or the free trial ended — core/plans.ts). The screens are
 * locked too (workspace PlanLockGate); this stops a tab opened before the lock, or a direct call.
 * Refused = sent to what stays open: the owner to Plan & billing, a staff device to My shift.
 * Only Plan & billing, My shift and staff sign-in actions use getOrgContext instead
 * (writable-actions.test.ts checks every action file).
 */
export const getWritableOrgContext = cache(async (): Promise<OrgContext> => {
     const ctx = await getOrgContext()
     if ((await planLockNow(ctx.payload, ctx.organization))?.kind === 'locked')
          redirect(ctx.staffMode ? APP_ROUTES.myShift : APP_ROUTES.settingsBilling)
     return ctx
})

/** Page guard: earlier steps can be re-opened to edit them, later steps can't be skipped to. */
export async function requireStep(page: Exclude<OnboardingStep, 'done'>) {
     const ctx = await getOnboardingContext()
     if (stepIndex(page) > stepIndex(ctx.step)) redirect(STEP_PATHS[ctx.step])
     return ctx
}

/** Step saved → the step to resume at. Editing an earlier step never moves progress back. */
export function nextStepAfter(current: OnboardingStep, saved: Exclude<OnboardingStep, 'done'>) {
     const next = ONBOARDING_STEPS[stepIndex(saved) + 1] ?? 'done'
     return stepIndex(next) > stepIndex(current) ? next : current
}

/** Public origin for links guests open (QR codes): serverURL in production, else this request's host. */
export async function getPublicOrigin(): Promise<string> {
     const fromConfig = getServerURL()
     if (fromConfig) return fromConfig
     const h = await headers()
     const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
     const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
     return `${proto}://${host}`
}

/**
 * How many tables this outlet may have: the plan's table limit (free trial = Growth) minus the
 * tables in the organization's other outlets, never more than the 200-per-outlet maximum.
 */
export async function maxTablesFor(ctx: OnboardingContext): Promise<number> {
     if (!ctx.organization) return TABLE_LIMITS.perOutlet
     const { limits } = await limitsNow(ctx.payload, ctx.organization)
     if (!limits) return TABLE_LIMITS.perOutlet
     const { totalDocs: elsewhere } = ctx.outlet
          ? await ctx.payload.count({
                 collection: 'tables',
                 where: {
                      and: [
                           { tenant: { equals: ctx.organization.id } },
                           { outlet: { not_equals: ctx.outlet.id } },
                      ],
                 },
                 overrideAccess: true,
            })
          : { totalDocs: 0 }
     return Math.max(1, Math.min(TABLE_LIMITS.perOutlet, limits.tables - elsewhere))
}
