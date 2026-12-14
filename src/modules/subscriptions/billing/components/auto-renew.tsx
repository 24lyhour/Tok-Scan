'use client'

import { AlertTriangle, CreditCard, RefreshCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type ReactNode, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { usePaymentStatus } from '@/shared/components/payment'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { cancelAutoRenewLink, checkAutoRenewLink, stopAutoRenew } from '../actions'
import { showCardSuccess } from './card-success'
import { BTN_GHOST } from './ui'

/**
 * Auto-renew (ABA Credentials on File): the card saved at ABA and how it stands — on (charged each
 * month a few days before the period ends), waiting for ABA to confirm the card (asked every few
 * seconds, for a few minutes), not saved (ABA never answered: refused on its own page, or the link
 * was left), or stopped after declines. Turn off removes the card at ABA; the plan runs to its end.
 */
export function AutoRenew({
     status,
     method,
     card,
     amount,
     plan,
     until,
     lastError,
     stoppedExpired = false,
     expiresOn,
     expired = false,
     warning,
     retry,
}: {
     status: 'pending' | 'active' | 'failed' | 'notSaved'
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
     /** Stopped because the card had expired when the renewal was due (never charged) */
     stoppedExpired?: boolean
     /** The saved card / ABA account expires within 30 days (formatted), else null */
     expiresOn: string | null
     /** `expiresOn` has passed: auto-renew can't charge the card */
     expired?: boolean
     /** It can't pay the booked next plan (a card saved for another price, or yearly), else null */
     warning?: string | null
     /** Declined, tried again on a later day (still on): when, why, and the next try */
     retry?: string | null
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.autoRenew
     const router = useRouter()
     const [stopping, startStop] = useTransition()
     const saved = card ?? copy.savedCard
     // Stopped (declined) or never saved: a warning, put away with "OK"
     const failed = status === 'failed' || status === 'notSaved'
     // A link still waiting for ABA (its window closed, page left): nothing saved yet — "Stop linking"
     const linking = status === 'pending' && method !== 'subscription'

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
               if (linking) {
                    const result = await cancelAutoRenewLink()
                    if (!result.ok) toast.error(m.errors[result.error])
                    // ABA saved it in that moment: kept
                    else if (result.status === 'active')
                         showCardSuccess({
                              title: m.link.success,
                              note: interpolate(m.link.successNote, { plan, amount }),
                         })
                    else toast.success(copy.linkStopped)
               } else {
                    const result = await stopAutoRenew()
                    if (result.ok) toast.success(copy.stopped)
                    else toast.error(m.errors[result.error])
               }
               router.refresh()
          })
     const stopLabel = failed ? copy.dismiss : linking ? copy.stopLink : copy.turnOff

     const text =
          status === 'active'
               ? interpolate(copy.on, { card: saved, amount, plan, date: until ?? '' })
               : status === 'pending'
                 ? method === 'subscription'
                      ? copy.pending
                      : copy.pendingLink
                 : status === 'notSaved'
                   ? copy.notSaved
                   : interpolate(stoppedExpired ? copy.failedExpired : copy.failed, {
                          card: saved,
                          error: lastError ?? '',
                     })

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
                         {status === 'active' && expiresOn && (
                              <Heads
                                   testId={expired ? 'auto-renew-expired' : 'auto-renew-expiring'}
                              >
                                   {interpolate(expired ? copy.expired : copy.expiring, {
                                        card: saved,
                                        date: expiresOn,
                                   })}
                              </Heads>
                         )}
                         {status === 'active' && retry && (
                              <Heads testId="auto-renew-retry">{retry}</Heads>
                         )}
                         {status === 'active' && warning && (
                              <Heads testId="auto-renew-cant-pay">{warning}</Heads>
                         )}
                    </div>
               </div>
               <TokScanConfirmModal
                    title={
                         failed ? copy.dismissTitle : linking ? copy.stopLinkTitle : copy.offTitle
                    }
                    description={
                         status === 'notSaved'
                              ? copy.notSavedDismissBody
                              : failed
                                ? copy.dismissBody
                                : linking
                                  ? copy.stopLinkBody
                                  : copy.offBody
                    }
                    trigger={
                         <Button className={BTN_GHOST} isDisabled={stopping}>
                              {stopLabel}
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
                                   {stopLabel}
                              </button>
                         </>
                    )}
               />
          </section>
     )
}

/** A heads-up under auto-renew (card expiring, can't pay the next plan): saffron, never an error */
function Heads({ testId, children }: { testId: string; children: ReactNode }) {
     return (
          <p
               data-testid={testId}
               className="mt-2 flex items-start gap-1.5 rounded-xl bg-saffron-50 px-3 py-2 text-sm text-ink"
          >
               <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-saffron-600" />
               {children}
          </p>
     )
}
