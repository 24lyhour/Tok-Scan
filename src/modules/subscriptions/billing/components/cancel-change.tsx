'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { cancelPlanChoice } from '../actions'
import { BTN_GHOST } from './ui'

/**
 * Cancels a booked change not paid yet: the current plan simply continues (nothing was charged,
 * so nothing to refund). Booking again is one click away, so no confirmation.
 */
export function useCancelChange(currentPlan: string) {
     const { m } = useTranslations('subscriptions')
     const router = useRouter()
     const [pending, start] = useTransition()
     const cancel = (invoiceId: number) =>
          start(async () => {
               const result = await cancelPlanChoice(invoiceId)
               if (result.ok) toast.success(interpolate(m.current.cancelled, { plan: currentPlan }))
               else toast.error(m.errors[result.error])
               router.refresh()
          })
     return { cancel, pending }
}

/** "Cancel change" under the booked change on the Current plan card */
export function CancelChange({
     invoiceId,
     currentPlan,
     className,
}: {
     invoiceId: number
     /** The plan that continues, named in the toast */
     currentPlan: string
     className?: string
}) {
     const { m } = useTranslations('subscriptions')
     const { cancel, pending } = useCancelChange(currentPlan)
     return (
          <button
               type="button"
               data-testid="cancel-change"
               disabled={pending}
               onClick={() => cancel(invoiceId)}
               className={cn(BTN_GHOST, 'h-9 px-3 text-xs', className)}
          >
               {m.current.cancelChange}
          </button>
     )
}
