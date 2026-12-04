'use client'

import { ShoppingBag, UtensilsCrossed } from 'lucide-react'
import Link from 'next/link'

import type { BillingContent } from '@/i18n/en/billing'
import { cn } from '@/shared/lib/utils'

import { posHref, SALE_TYPE_COOKIE, type SaleType } from '../href'

/** Remembered on this device for a year: the next New sale opens on the same tab */
const remember = (type: SaleType) => {
     document.cookie = `${SALE_TYPE_COOKIE}=${type}; path=/; max-age=31536000; samesite=lax`
}

/**
 * New sale: Takeaway / Dine-in tabs (decided 2026-12-04). Only how the guest eats, recorded on the
 * order: no table either way, paid first; Dine-in has the service charge, Takeaway doesn't. The
 * last one picked is remembered on this device (a cashier doing a run of takeaways taps it once).
 */
export function SaleTypeTabs({
     current,
     copy,
}: {
     current: SaleType
     copy: BillingContent['pos']['saleType']
}) {
     const tabs = [
          { type: 'takeaway' as const, label: copy.takeaway, Icon: ShoppingBag },
          { type: 'dine_in' as const, label: copy.dining, Icon: UtensilsCrossed },
     ]
     return (
          <nav aria-label={copy.label} className="grid grid-cols-2 gap-1 rounded-xl bg-paper p-1">
               {tabs.map(({ type, label, Icon }) => {
                    const on = type === current
                    return (
                         <Link
                              key={type}
                              href={posHref({ eat: type })}
                              replace
                              scroll={false}
                              aria-current={on || undefined}
                              onClick={() => remember(type)}
                              className={cn(
                                   'flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-brand-300',
                                   on
                                        ? 'bg-white text-brand-700 shadow-sm'
                                        : 'text-ink-2 hover:text-ink',
                              )}
                         >
                              <Icon aria-hidden className="size-4" />
                              {label}
                         </Link>
                    )
               })}
          </nav>
     )
}
