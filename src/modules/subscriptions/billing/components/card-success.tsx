'use client'

import { CircleCheck } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'
import { TokScanModal } from '@/shared/components/tok-scan-modal'
import { cn } from '@/shared/lib/utils'

import { BTN_PAY } from './ui'

/**
 * "Payment successful" after a card payment, "Auto-renew is on" after a link. Kept apart from
 * their dialogs: once paid / saved the page refreshes and the open invoice (with its dialog) is
 * gone — this one stays on the page.
 */
type Paid = { title: string; amount?: string; note: string } | null

let paid: Paid = null
const listeners = new Set<() => void>()
const set = (next: Paid) => {
     paid = next
     for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
     listeners.add(listener)
     return () => listeners.delete(listener)
}

/** Called by the card / link dialog when ABA says paid / saved */
export const showCardSuccess = (shown: NonNullable<Paid>) => set(shown)

export function CardSuccess() {
     const { m } = useTranslations('subscriptions')
     const shown = useSyncExternalStore(
          subscribe,
          () => paid,
          () => null,
     )
     if (!shown) return null
     return (
          <TokScanModal
               isOpen
               onOpenChange={(open) => !open && set(null)}
               title={shown.title}
               size="sm"
               hideClose
          >
               <div
                    className="space-y-4 px-5 pb-5 text-center sm:px-6 sm:pb-6"
                    data-testid="card-paid"
               >
                    <CircleCheck aria-hidden className="mx-auto size-12 text-brand-600" />
                    {shown.amount && (
                         <p className="tabular text-2xl font-bold text-ink">{shown.amount}</p>
                    )}
                    <p className="text-sm text-ink-2">{shown.note}</p>
                    <button
                         type="button"
                         onClick={() => set(null)}
                         className={cn(BTN_PAY, 'w-full')}
                    >
                         {m.card.done}
                    </button>
               </div>
          </TokScanModal>
     )
}
