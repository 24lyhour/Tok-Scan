import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'

import type { WorkspaceContent } from '@/i18n/messages'
import { PLAN_GRACE_DAYS, PLAN_NAMES, type PlanLock, type PlanTier } from '@/modules/core'
import { PlanBanner } from '@/modules/subscriptions'
import { LinkButton } from '@/shared/components/ui/button'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { SUPPORT } from '@/shared/config/contact'
import { formatDate, interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'

import { PlanLockGate } from './plan-lock-gate'

/** Pages that work even when locked: pay the plan, and close a staff member's shift */
const OPEN_WHEN_LOCKED = [APP_ROUTES.settingsBilling, APP_ROUTES.myShift] as const

/**
 * Wraps every app page (AppShell): nothing while the plan runs; in its grace days a red bar on
 * top ("pay by …, or tok-scan locks"); locked, the lock screen instead of the page. The owner /
 * admins get "Pay now" (Plan & billing); staff are told to ask the owner.
 */
export function PlanLockFrame({
     lock,
     tier,
     canPay,
     m,
     locale,
     children,
}: {
     lock: PlanLock | null
     tier: PlanTier
     /** The owner / an admin in their own browser (Plan & billing) */
     canPay: boolean
     m: WorkspaceContent['planLock']
     locale: Locale
     children: ReactNode
}) {
     if (!lock) return children
     const trial = tier === 'trial'
     const values = {
          plan: trial ? '' : PLAN_NAMES[tier],
          date: formatDate(lock.endedAt, locale),
          locks: formatDate(lock.locksAt, locale),
          days: localizeDigits(PLAN_GRACE_DAYS, locale),
     }
     const action = canPay
          ? { label: trial ? m.choose : m.pay, href: APP_ROUTES.settingsBilling }
          : null

     const banner =
          lock.kind === 'grace' ? (
               <div className="mx-auto mb-5 max-w-6xl">
                    <PlanBanner
                         testId="plan-grace"
                         warn
                         text={interpolate(canPay ? m.grace : m.graceStaff, values)}
                         action={action}
                    />
               </div>
          ) : null

     const screen =
          lock.kind === 'locked' ? (
               <section
                    data-testid="plan-locked"
                    aria-labelledby="plan-locked-title"
                    className="mx-auto mt-10 max-w-lg rounded-2xl border border-line bg-white px-6 py-8 text-center shadow-raised"
               >
                    <span
                         aria-hidden
                         className="mx-auto grid size-12 place-items-center rounded-2xl bg-error/10 text-error"
                    >
                         <Lock className="size-6" />
                    </span>
                    <h2 id="plan-locked-title" className="mt-4 text-lg font-bold text-ink">
                         {m.lockedTitle}
                    </h2>
                    <p className="mt-2 text-sm text-ink-2">
                         {interpolate(
                              canPay ? (trial ? m.lockedTrial : m.locked) : m.lockedStaff,
                              values,
                         )}
                    </p>
                    <p className="mt-2 text-xs text-ink-3">{m.guests}</p>
                    {action && (
                         <LinkButton href={action.href} className="mt-5 h-11 rounded-xl px-5">
                              {action.label}
                         </LinkButton>
                    )}
                    <a
                         href={SUPPORT.telegram}
                         target="_blank"
                         rel="noreferrer"
                         className="mt-4 block text-xs font-semibold text-brand-700 hover:underline"
                    >
                         {m.help}
                    </a>
               </section>
          ) : null

     return (
          <PlanLockGate open={OPEN_WHEN_LOCKED} banner={banner} screen={screen}>
               {children}
          </PlanLockGate>
     )
}
