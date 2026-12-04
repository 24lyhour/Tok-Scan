import { ChevronRight, Wallet } from 'lucide-react'
import Link from 'next/link'

import type { BillingContent } from '@/i18n/en/billing'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatTime, interpolate } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import { cashPair } from '../../drawer/components/drawer-ui'
import type { OpenDrawer } from '../../drawer/data'

/**
 * Top of the Billing page (guide p.14 header "Drawer: $412.50"): what the open drawer should hold
 * (dollars, and Riel when it has some),
 * since when and who opened it — or, closed, a warning with the way to open it (cash can't be
 * taken until then). Opens the Cash drawer page, or (`href`, on the POS) its panel over the register.
 */
export function DrawerBar({
     drawer,
     locale,
     copy,
     href = APP_ROUTES.cashDrawer,
}: {
     drawer: OpenDrawer | null
     locale: Locale
     copy: BillingContent['desk']
     /** Where it goes (default: the Cash drawer page) */
     href?: string
}) {
     return (
          <Link
               href={href}
               scroll={false}
               className={cn(
                    'group flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition-colors hover:border-brand-700/40 hover:bg-paper',
                    drawer
                         ? 'border-line bg-white text-ink'
                         : 'border-saffron-300 bg-saffron-50 font-medium text-ink',
               )}
          >
               <Wallet aria-hidden className="size-5 shrink-0 text-brand-700" />
               <span className="tabular min-w-0 flex-1">
                    {drawer
                         ? interpolate(copy.drawerOpen, {
                                amount: cashPair(
                                     drawer.totals.expected,
                                     drawer.totals.khr.expected,
                                ),
                                time: formatTime(
                                     clockAtRestaurant(new Date(drawer.openedAt)).time,
                                     locale,
                                ),
                                name: drawer.openedBy,
                           })
                         : copy.drawerClosed}
               </span>
               {!drawer && (
                    <span className="shrink-0 font-semibold text-brand-700">
                         {copy.openDrawerLink}
                    </span>
               )}
               <ChevronRight
                    aria-hidden
                    className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5"
               />
          </Link>
     )
}
