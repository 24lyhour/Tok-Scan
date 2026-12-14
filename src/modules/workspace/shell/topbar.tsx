'use client'

import { Sparkles } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { useTranslations } from '@/i18n/client'
import type { PlanTier } from '@/modules/core'
import { ShellTopbar } from '@/shared/components/shell'
import { cn } from '@/shared/lib/utils'

import { navItemFor } from './nav'
import { PLAN_LOOK } from './plan-look'

const BADGE =
     'hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors duration-120 sm:inline-flex'
/** A staff device's badge (its role, not a plan) */
const ROLE_BADGE = 'bg-saffron-50 text-ink'

/**
 * Restaurant app top bar (guide p.8 / p.24): "Group · Today, date", the page title, plan badge.
 * The title comes from the sidebar menu (nav.ts), so pages never repeat it.
 */
export function Topbar({
     today,
     planBadge,
     planHref,
     tier,
}: {
     today: string
     planBadge: string
     /** The restaurant's plan: its badge's look (none on a staff device, which shows its role) */
     tier?: PlanTier
     /** Owners / admins: the badge opens Plan & billing */
     planHref?: string
}) {
     const { m } = useTranslations('workspace')
     const common = useTranslations('common').m
     const { group, item } = navItemFor(usePathname())

     return (
          <ShellTopbar
               eyebrow={`${m.nav.groups[group]} · ${today}`}
               title={m.nav.items[item.id]}
               searchPlaceholder={m.topbar.search}
               notificationsLabel={m.topbar.notifications}
               soonLabel={common.states.soon}
          >
               {(() => {
                    const look = tier ? PLAN_LOOK[tier] : null
                    const Icon = look?.icon ?? Sparkles
                    const content = (
                         <>
                              <Icon
                                   aria-hidden
                                   className={cn('size-3.5', look?.tint ?? 'text-saffron-600')}
                              />
                              {planBadge}
                         </>
                    )
                    const className = cn(BADGE, look?.badge ?? ROLE_BADGE)
                    return planHref ? (
                         <Link
                              href={planHref}
                              title={m.plan.manage}
                              data-testid="plan-badge"
                              data-tier={tier}
                              className={className}
                         >
                              {content}
                         </Link>
                    ) : (
                         <span data-testid="plan-badge" data-tier={tier} className={className}>
                              {content}
                         </span>
                    )
               })()}
          </ShellTopbar>
     )
}
