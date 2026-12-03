import { Wallet } from 'lucide-react'
import Link from 'next/link'

import type { BillingContent } from '@/i18n/en/billing'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, formatTime, interpolate } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import type { OpenDrawer } from '../../drawer/data'

/**
 * Top of the Billing page (guide p.14 header "Drawer: $412.50"): what the open drawer should hold,
 * since when and who opened it — or, closed, a warning with the way to open it (cash can't be
 * taken until then).
 */
export function DrawerBar({
     drawer,
     locale,
     copy,
}: {
     drawer: OpenDrawer | null
     locale: Locale
     copy: BillingContent['desk']
}) {
     return (
          <Link
               href={APP_ROUTES.cashDrawer}
               className={cn(
                    'flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm hover:bg-paper',
                    drawer
                         ? 'border-line bg-white text-ink'
                         : 'border-saffron-300 bg-saffron-50 font-medium text-ink',
               )}
          >
               <Wallet aria-hidden className="size-5 shrink-0 text-brand-700" />
               <span className="tabular min-w-0 flex-1">
                    {drawer
                         ? interpolate(copy.drawerOpen, {
                                amount: formatMoney(drawer.totals.expected, 'USD', { cents: true }),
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
          </Link>
     )
}
