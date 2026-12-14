import type { LucideIcon } from 'lucide-react'

import { cn } from '@/shared/lib/utils'

/** ABA PayWay's own logos (their merchant guideline), unchanged — in `public/payments/` */
export const PAYMENT_LOGOS = {
     abaKhqr: '/payments/aba-khqr.svg',
     abaPay: '/payments/aba-pay.svg',
     cards: '/payments/cards.svg',
     /** Visa · Mastercard · UnionPay · JCB, in one row */
     cardSchemes: '/payments/card-schemes.svg',
} as const

/** The card schemes' names (the row's alt text — brand names, the same in every language) */
export const CARD_SCHEMES = 'Visa, Mastercard, UnionPay, JCB'

/**
 * A payment method's square tile, the shape of ABA's logo tiles: the method's logo when it has one
 * (ABA KHQR, cards), otherwise its icon on paper (ABA Pay, cash).
 */
export function PaymentMethodTile({
     logo,
     icon: Icon,
     className,
}: {
     logo?: string
     icon?: LucideIcon
     className?: string
}) {
     if (logo) {
          return (
               // eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG from /public
               <img
                    src={logo}
                    alt=""
                    width={40}
                    height={40}
                    className={cn('size-10 shrink-0', className)}
               />
          )
     }
     return (
          <span
               className={cn(
                    'grid size-10 shrink-0 place-items-center rounded-[0.6rem] bg-paper text-ink',
                    className,
               )}
          >
               {Icon && <Icon aria-hidden className="size-5" />}
          </span>
     )
}
