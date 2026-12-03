import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getCurrentUser, getOrgContext, getStaffDevice } from '@/modules/tenancy'
import { organizationProfileOf } from '@/modules/tenancy/rules'
import { Logo } from '@/shared/components/brand/logo'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'

import { ExitStaffMode } from './components/exit-staff-mode'
import { PinPad } from './components/pin-pad'
import { RestaurantClock } from '@/shared/components/restaurant-clock'

/** The branch and the time the pad opened */
async function padData() {
     const { organization, outlet } = await getOrgContext()
     return { organization, outlet, now: Date.now() }
}

export async function staffSignInMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('staff')
     return { title: m.pad.title, robots: { index: false } }
}

/**
 * /staff-sign-in — the PIN pad of a device in staff mode (Module 12 spec §3), full screen, no
 * sidebar. Not in staff mode: the owner's browser goes to Staff (where staff mode starts), anyone
 * else to the login page.
 */
export async function StaffSignInPage() {
     const device = await getStaffDevice()
     if (!device) {
          const { user } = await getCurrentUser()
          redirect(user ? APP_ROUTES.staff : '/login')
     }
     const { organization, outlet, now } = await padData()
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
