'use client'

import { AlertTriangle, CreditCard, RefreshCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { usePaymentStatus } from '@/shared/components/payment'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { checkAutoRenewLink, stopAutoRenew } from '../actions'
import { showCardSuccess } from './card-success'
import { BTN_GHOST } from './ui'

/**
 * Auto-renew (ABA Credentials on File): the card saved at ABA and how it stands — on (charged each
 * month a few days before the period ends), waiting for ABA to confirm the card (asked every few
 * seconds), or stopped after declines. Turn off removes the card at ABA; the plan runs to its end.
 */
export function AutoRenew({
     status,
     method,
     card,
     amount,
     plan,
     until,
     lastError,
}: {
     status: 'pending' | 'active' | 'failed'
     /** Saved with a first payment, or linked without paying */
     method: 'subscription' | 'linkCard' | 'linkAccount'
     /** "Visa •••• 4242", or null before ABA says */
     card: string | null
     /** "$49.00" */
     amount: string
     plan: string
     /** The paid period's end, formatted */
     until: string | null
     lastError: string | null
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.autoRenew
     const router = useRouter()
     const [stopping, startStop] = useTransition()
     const saved = card ?? copy.savedCard
     const failed = status === 'failed'

     // Waiting for ABA's token (e.g. back from ABA's card page): asks until it is saved
     usePaymentStatus(
          async () => {
               const result = await checkAutoRenewLink()
               if (!result.ok || result.status === 'pending') return false
               // Linked without paying (a payment shows its own "Payment successful")
               if (result.status === 'active' && method !== 'subscription')
                    showCardSuccess({
                         title: m.link.success,
                         note: interpolate(m.link.successNote, { plan, amount }),
                    })
               router.refresh()
               return true
          },
          { key: `auto-renew-${method}`, everyMs: 4000, enabled: status === 'pending' },
     )

     const stop = () =>
          startStop(async () => {
               const result = await stopAutoRenew()
               if (result.ok) toast.success(copy.stopped)
               else toast.error(m.errors[result.error])
               router.refresh()
          })

     const text =
          status === 'active'
               ? interpolate(copy.on, { card: saved, amount, plan, date: until ?? '' })
               : status === 'pending'
                 ? method === 'subscription'
                      ? copy.pending
                      : copy.pendingLink
                 : interpolate(copy.failed, { card: saved, error: lastError ?? '' })

     return (
          <section
               data-testid="auto-renew"
               aria-label={copy.title}
               className={cn(
                    'flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white px-5 py-4',
                    failed ? 'border-error/40' : 'border-line',
               )}
          >
               <div className="flex min-w-0 items-start gap-3">
                    <span
                         aria-hidden
                         className={cn(
                              'grid size-9 shrink-0 place-items-center rounded-xl',
                              failed ? 'bg-error/10 text-error' : 'bg-brand-50 text-brand-700',
                         )}
                    >
                         {failed ? (
                              <AlertTriangle className="size-4" />
                         ) : status === 'active' ? (
                              <RefreshCw className="size-4" />
                         ) : (
                              <CreditCard className="size-4" />
                         )}
                    </span>
                    <div className="min-w-0">
                         <p className="text-sm font-semibold text-ink">
                              {copy.title} · {copy.states[status]}
                         </p>
                         <p className="text-sm text-ink-2">{text}</p>
                    </div>
               </div>
               <TokScanConfirmModal
                    title={failed ? copy.dismissTitle : copy.offTitle}
                    description={failed ? copy.dismissBody : copy.offBody}
                    trigger={
                         <Button className={BTN_GHOST} isDisabled={stopping}>
                              {failed ? copy.dismiss : copy.turnOff}
                         </Button>
                    }
                    actions={(close) => (
                         <>
                              <button type="button" onClick={close} className={BTN_GHOST}>
                                   {copy.keep}
                              </button>
                              <button
                                   type="button"
                                   disabled={stopping}
                                   onClick={() => {
                                        stop()
                                        close()
                                   }}
                                   className="inline-flex h-10 items-center rounded-xl bg-error px-4 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                              >
                                   {failed ? copy.dismiss : copy.turnOff}
                              </button>
                         </>
                    )}
               />
          </section>
     )
}
