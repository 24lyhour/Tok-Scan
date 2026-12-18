'use client'

import { ChefHat } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { printInFrame } from '@/shared/lib/print/print-frame'

/** Print these orders' kitchen tickets (one paper each) in the hidden print frame */
export function printKitchenTickets(
     ids: readonly number[],
     callbacks: { onFail?: () => void; onDone?: () => void } = {},
) {
     printInFrame(`${APP_ROUTES.kitchenTickets}?ids=${ids.join(',')}&print=1`, callbacks)
}

/**
 * **Kitchen ticket** on an order (decided 2026-12-18): prints its paper ticket on a tap — the
 * fallback when it didn't print by itself (no internet, paper out, printer off) or a second copy
 * is wanted. Works whatever Settings → Printer says. On the Orders page's order and the POS's
 * Orders panel.
 */
export function KitchenTicketButton({
     orderId,
     className,
}: {
     orderId: number
     className: string
}) {
     const copy = useTranslations('ordering').m.kitchen
     return (
          <button
               type="button"
               onClick={() =>
                    printKitchenTickets([orderId], {
                         onFail: () => toast.error(copy.paperTapFailed),
                    })
               }
               className={className}
          >
               <ChefHat aria-hidden className="size-4" />
               {copy.paperPrint}
          </button>
     )
}
