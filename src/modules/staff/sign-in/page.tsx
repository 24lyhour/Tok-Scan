import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getCurrentUser, getOrgContext, getStaffDevice } from '@/modules/tenancy'
import { organizationProfileOf } from '@/modules/tenancy/rules'
import { Logo } from '@/shared/components/brand/logo'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'

import { settleBranchSafely } from '../server/shifts'
import { ExitStaffMode } from './components/exit-staff-mode'
import { PinPad } from './components/pin-pad'
import { StartDevice } from './components/start-device'
import { RestaurantClock } from '@/shared/components/restaurant-clock'

/** The branch, the time the pad opened, and how many of its staff can sign in */
async function padData() {
     const { payload, organization, outlet } = await getOrgContext()
     // Shifts forgotten here close now (Telegram hears of it while the next person signs in)
     await settleBranchSafely(payload, outlet.id, Date.now())
     const { totalDocs: staff } = await payload.count({
          collection: 'staff-members',
          where: { outlet: { equals: outlet.id }, active: { not_equals: false } },
          overrideAccess: true,
     })
     return { organization, outlet, staff, now: Date.now() }
}

export async function staffSignInMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('staff')
     return { title: m.pad.title, robots: { index: false } }
}

/**
 * /staff-sign-in — the PIN pad of a device in staff mode (Module 12 spec §3), full screen, no
 * sidebar. Not in staff mode yet: the owner signed in here is asked, on this page, to use this
 * browser for staff sign-in (decided 2026-12-04 — before, a silent jump to Staff); someone signed
 * in who may not → the dashboard; nobody signed in → the login page, then back here.
 */
export async function StaffSignInPage() {
     const device = await getStaffDevice()
     if (!device) {
          const { user } = await getCurrentUser()
          if (!user) redirect(`/login?next=${encodeURIComponent(APP_ROUTES.staffSignIn)}`)
          return <StartHere />
     }
     const { organization, outlet, staff, now } = await padData()
     const { m, locale } = await getTranslations('staff')
     const common = (await getTranslations('common', locale)).m
     const logo = organizationProfileOf(organization).logoUrl

     return (
          <TranslationsProvider namespaces={['staff']}>
               <main className="flex min-h-dvh flex-col bg-brand-900 text-white">
                    <header className="flex items-center justify-between gap-4 px-5 py-4">
                         <Logo inverted size="sm" tagline={false} />
                         <p className="text-lg font-semibold">
                              <RestaurantClock initial={now} locale={locale} />
                         </p>
                    </header>
                    <section
                         aria-labelledby="pin-title"
                         className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-6"
                    >
                         <div className="flex flex-col items-center gap-3 text-center">
                              {logo ? (
                                   // eslint-disable-next-line @next/next/no-img-element -- the restaurant's own logo (any host)
                                   <img
                                        src={logo}
                                        alt=""
                                        className="size-16 rounded-2xl bg-white object-cover"
                                   />
                              ) : null}
                              <p className="text-sm text-white/70">
                                   {interpolate(m.pad.branch, {
                                        org: organization.name,
                                        branch: outlet.name,
                                   })}
                              </p>
                              <h1 id="pin-title" className="text-2xl font-bold">
                                   {m.pad.title}
                              </h1>
                              <p className="text-white/80">{m.pad.intro}</p>
                         </div>
                         {/* Nobody of this branch can sign in (none added, or all switched off):
                             said at once, not "Wrong PIN" after typing (decided 2026-12-15) */}
                         {staff === 0 && (
                              <p
                                   role="status"
                                   data-testid="no-staff"
                                   className="max-w-sm rounded-xl bg-white/10 px-4 py-3 text-center text-sm text-saffron-300"
                              >
                                   {interpolate(m.pad.noStaff, { branch: outlet.name })}
                              </p>
                         )}
                         <PinPad m={{ ...m.pad, errors: m.errors }} />
                    </section>
                    <footer className="flex justify-center px-4 pb-6">
                         <ExitStaffMode
                              ownerEmail={device.owner.email}
                              m={{ ...m.pad, errors: m.errors, cancel: common.actions.cancel }}
                         />
                    </footer>
               </main>
          </TranslationsProvider>
     )
}

/** The owner, signed in, this browser not a staff device yet: "Use this browser for staff sign-in?" */
async function StartHere() {
     const { outlet, can, staffMode } = await getOrgContext()
     if (staffMode || !can.manageStaff) redirect(APP_ROUTES.dashboard)
     const { m } = await getTranslations('staff')
     const copy = m.device
     return (
          <main className="flex min-h-dvh flex-col bg-brand-900 text-white">
               <header className="px-5 py-4">
                    <Logo inverted size="sm" tagline={false} />
               </header>
               <section
                    aria-labelledby="start-title"
                    className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-6 text-center"
               >
                    <h1 id="start-title" className="text-2xl font-bold">
                         {copy.startTitle}
                    </h1>
                    <p className="max-w-md text-white/80">
                         {interpolate(copy.startBody, { branch: outlet.name })}
                    </p>
                    <StartDevice label={copy.start} pendingLabel={copy.starting} />
                    <Link
                         href={APP_ROUTES.staff}
                         className="text-sm font-medium text-saffron-300 hover:underline"
                    >
                         {copy.back}
                    </Link>
               </section>
          </main>
     )
}
