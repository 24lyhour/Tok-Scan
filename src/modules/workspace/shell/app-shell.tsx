import { Repeat, Store } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { AssistantWidget } from '@/modules/agents'
import { PLAN_NAMES } from '@/modules/core'
import { MANAGER_ROLES, planLockNow } from '@/modules/core/payload'
import { usesKitchen } from '@/modules/ordering/rules'
import { ClockInReminder, switchStaff } from '@/modules/staff'
import { authRoutes, LogoutButton } from '@/modules/tenancy'
import { initials, ShellLayout } from '@/shared/components/shell'
import { sidebarCollapsed } from '@/shared/components/shell/server'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { SUPPORT } from '@/shared/config/contact'
import { formatDate, interpolate, localizeDigits } from '@/shared/i18n/format'

import { getWorkspaceContext } from '../server/context'
import { HideOn } from './hide-on'
import { PlanLockFrame } from './plan-lock'
import { PLAN_LOOK } from './plan-look'
import { Sidebar } from './sidebar'
import { Switcher } from './switcher'
import { Topbar } from './topbar'

/**
 * The signed-in app frame (guide p.8 / p.24): dark sidebar with the switcher, menu, plan and
 * user; a top bar with section · date, page title, search, plan badge and notifications.
 * It is the layout of every app page (src/app/(frontend)/(app)/layout.tsx): pages only render
 * their content; the title comes from the menu (nav.ts).
 */
export async function AppShell({ children }: { children: ReactNode }) {
     const ctx = await getWorkspaceContext()
     const { m, locale } = await getTranslations('workspace')
     const common = (await getTranslations('common', locale)).m
     const n = (value: number) => localizeDigits(value, locale)
     const { organization, user, plan } = ctx
     const name = user.name || user.email

     // "Free trial" on the trial; the plan's product name once tok-scan sets a paid plan
     const planLabel = plan.tier === 'trial' ? m.plan.trial : PLAN_NAMES[plan.tier]
     const PlanIcon = PLAN_LOOK[plan.tier].icon
     // Plan & billing is for the owner / admins in their own browser (never a staff device)
     const canManagePlan = !ctx.staffMode && MANAGER_ROLES.includes(ctx.role)
     const access = { can: ctx.can, staffMode: ctx.staffMode }
     // The plan ran out: grace days (a bar on every page), then locked (all but Plan & billing)
     const page = (
          <PlanLockFrame
               lock={await planLockNow(ctx.payload, organization)}
               tier={plan.tier}
               canPay={canManagePlan}
               m={m.planLock}
               locale={locale}
          >
               {children}
          </PlanLockFrame>
     )
     // A counter-service branch (Kitchen display off) has no kitchen screen to open
     const hidden = usesKitchen(ctx.outlet) ? [] : (['kitchen'] as const)

     // A device in staff mode (Module 12): who is working, "Switch staff" — no plan, no log out
     if (ctx.staffMode && ctx.member) {
          const staff = (await getTranslations('staff', locale)).m
          const member = ctx.member
          return (
               <TranslationsProvider namespaces={['workspace']}>
                    <ShellLayout
                         collapsed={await sidebarCollapsed()}
                         sidebar={
                              <Sidebar
                                   access={access}
                                   hidden={hidden}
                                   qrUnlocked={false}
                                   switcher={
                                        <div className="flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2.5">
                                             <Store
                                                  aria-hidden
                                                  className="size-4 shrink-0 text-saffron-300"
                                             />
                                             <span className="min-w-0 text-xs">
                                                  <span className="block truncate text-sm font-semibold text-white">
                                                       {organization.name}
                                                  </span>
                                                  <span className="block truncate text-white/60">
                                                       {ctx.outlet.name} · {m.staffMode.device}
                                                  </span>
                                             </span>
                                        </div>
                                   }
                                   footer={
                                        <div className="flex items-center gap-2.5 border-t border-white/10 px-1 pt-3">
                                             <span
                                                  aria-hidden
                                                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-saffron-500 text-xs font-bold text-white"
                                             >
                                                  {initials(member.name)}
                                             </span>
                                             <span className="min-w-0 flex-1 text-xs">
                                                  <span className="block truncate text-sm font-semibold text-white">
                                                       {member.name}
                                                  </span>
                                                  <span className="block truncate text-white/60">
                                                       {staff.roles[member.role]}
                                                  </span>
                                             </span>
                                             <form action={switchStaff}>
                                                  <button
                                                       type="submit"
                                                       title={m.staffMode.switch}
                                                       className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-white"
                                                  >
                                                       <Repeat aria-hidden className="size-4" />
                                                       {m.staffMode.switch}
                                                  </button>
                                             </form>
                                        </div>
                                   }
                              />
                         }
                         topbar={
                              <Topbar
                                   today={interpolate(m.topbar.today, {
                                        date: formatDate(new Date(), locale),
                                   })}
                                   planBadge={staff.roles[member.role]}
                              />
                         }
                    >
                         {page}
                    </ShellLayout>
                    <ClockInReminder payload={ctx.payload} staffId={member.id} />
               </TranslationsProvider>
          )
     }

     const footer = (
          <>
               {/* Plan card — owners / admins open Plan & billing from it */}
               <PlanCardFrame
                    href={canManagePlan ? APP_ROUTES.settingsBilling : null}
                    label={m.plan.manage}
               >
                    <p className="flex items-center justify-between gap-2">
                         <span className="flex items-center gap-1 font-semibold text-saffron-300">
                              <PlanIcon aria-hidden className="size-3.5" />
                              {planLabel}
                         </span>
                         {plan.limits && (
                              <span className="text-white/60">
                                   {interpolate(m.plan.outlets, {
                                        used: n(ctx.outlets.length),
                                        max: n(plan.limits.outlets),
                                   })}
                              </span>
                         )}
                    </p>
                    {plan.tier === 'trial' && organization.trialEndsAt && (
                         <p className="mt-1 text-white/60">
                              {interpolate(m.plan.ends, {
                                   date: formatDate(organization.trialEndsAt, locale),
                              })}
                              {canManagePlan && (
                                   <>
                                        {' · '}
                                        <span className="font-semibold text-white underline decoration-white/30">
                                             {m.plan.choose}
                                        </span>
                                   </>
                              )}
                         </p>
                    )}
                    {plan.tier !== 'trial' && organization.paidUntil && (
                         <p className="mt-1 text-white/60">
                              {interpolate(m.plan.paidUntil, {
                                   date: formatDate(organization.paidUntil, locale),
                              })}
                         </p>
                    )}
               </PlanCardFrame>
               {/* User */}
               <div className="flex items-center gap-2.5 border-t border-white/10 px-1 pt-3">
                    <span
                         aria-hidden
                         className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white"
                    >
                         {initials(name)}
                    </span>
                    <span className="min-w-0 flex-1 text-xs">
                         <span className="block truncate text-sm font-semibold text-white">
                              {name}
                         </span>
                         <span className="block truncate text-white/60">
                              {interpolate(m.user.role, {
                                   role: m.switcher.roles[ctx.role],
                                   org: organization.name,
                              })}
                         </span>
                    </span>
                    <LogoutButton
                         label={common.actions.logOut}
                         texts={{ ...common.logout, cancel: common.actions.cancel }}
                         loginHref={authRoutes.login}
                         className="text-white/70 hover:bg-white/10 hover:text-white"
                    />
               </div>
          </>
     )

     return (
          <TranslationsProvider namespaces={['workspace', 'assistant']}>
               <ShellLayout
                    collapsed={await sidebarCollapsed()}
                    sidebar={
                         <Sidebar
                              access={access}
                              hidden={hidden}
                              qrUnlocked={ctx.qrUnlocked}
                              switcher={
                                   <Switcher
                                        organizations={ctx.organizations}
                                        outlets={ctx.outlets}
                                        maxOutlets={plan.limits?.outlets ?? null}
                                        bookedPlan={
                                             plan.booked ? PLAN_NAMES[plan.booked.plan] : null
                                        }
                                        canManage={canManagePlan}
                                        upgradeHref={APP_ROUTES.settingsBilling}
                                   />
                              }
                              footer={footer}
                         />
                    }
                    topbar={
                         <Topbar
                              today={interpolate(m.topbar.today, {
                                   date: formatDate(new Date(), locale),
                              })}
                              planBadge={planLabel}
                              planHref={canManagePlan ? APP_ROUTES.settingsBilling : undefined}
                              tier={plan.tier}
                         />
                    }
               >
                    {page}
               </ShellLayout>
               {/* Not over the POS register: its Charge / Send sit bottom right */}
               <HideOn paths={[APP_ROUTES.pos]}>
                    <AssistantWidget
                         audience="owner"
                         name={name.split(/[\s@]/)[0]}
                         links={{ contact: SUPPORT.telegram }}
                    />
               </HideOn>
          </TranslationsProvider>
     )
}

const PLAN_CARD =
     'block rounded-xl border border-saffron-500/40 bg-saffron-500/10 px-3 py-2.5 text-xs'

/** The sidebar's plan card: a link to Plan & billing for owners / admins, plain for the others */
function PlanCardFrame({
     href,
     label,
     children,
}: {
     href: string | null
     label: string
     children: ReactNode
}) {
     if (!href) return <div className={PLAN_CARD}>{children}</div>
     return (
          <Link
               href={href}
               title={label}
               data-testid="sidebar-plan"
               className={`${PLAN_CARD} transition-colors duration-120 hover:bg-saffron-500/20`}
          >
               {children}
          </Link>
     )
}
