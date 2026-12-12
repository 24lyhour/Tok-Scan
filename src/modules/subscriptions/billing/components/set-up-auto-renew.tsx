'use client'

import { CreditCard, FlaskConical, RefreshCw, Smartphone } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { type AbaWebCheckout, openAbaCheckout } from '@/modules/payment-methods/rules'
import {
     CARD_SCHEMES,
     mmss,
     PAYMENT_LOGOS,
     useCountdown,
     usePaymentStatus,
} from '@/shared/components/payment'
import { TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import { checkAutoRenewLink, linkAutoRenew, simulateAutoRenewLink } from '../actions'
import { submitTopLevel } from './aba-form'
import { showCardSuccess } from './card-success'
import { FakeCardPage } from './fake-card-page'
import { BTN_GHOST, BTN_PAY } from './ui'

type Method = 'linkCard' | 'linkAccount'

type Started =
     | { method: 'linkCard'; web: AbaWebCheckout | null; fake: boolean }
     | { method: 'linkAccount'; qrSvg: string; deeplink: string; expiresAt: string; fake: boolean }

/** How often the page asks whether ABA saved the card / account */
const POLL_MS = 4000

/**
 * "Set up auto-renew" without paying now (ABA Credentials on File — tok-scan's plan only), for a
 * monthly plan still running: link a card (ABA's own card page: number, expiry, CVV, 3-D Secure —
 * tok-scan never sees it) or an ABA account (ABA's QR on a computer, ABA Mobile on a phone). The
 * monthly price is then charged a few days before each period ends. Local fake bank: a pretend card
 * page / QR answered here.
 */
export function SetUpAutoRenew({
     plan,
     amount,
     holder,
}: {
     plan: string
     /** "$49.00" */
     amount: string
     /** The owner's name, for the pretend card page */
     holder: string
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.link
     const [method, setMethod] = useState<Method | null>(null)

     return (
          <section
               data-testid="set-up-auto-renew"
               aria-label={copy.title}
               className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-5 py-4"
          >
               <div className="flex min-w-0 items-start gap-3">
                    <span
                         aria-hidden
                         className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"
                    >
                         <RefreshCw className="size-4" />
                    </span>
                    <div className="min-w-0">
                         <p className="text-sm font-semibold text-ink">{copy.title}</p>
                         <p className="text-sm text-ink-2">
                              {interpolate(copy.body, { plan, amount })}
                         </p>
                    </div>
               </div>
               <div className="flex flex-wrap gap-2">
                    <button
                         type="button"
                         onClick={() => setMethod('linkCard')}
                         className={BTN_GHOST}
                    >
                         <CreditCard aria-hidden className="size-4" />
                         {copy.card}
                    </button>
                    <button
                         type="button"
                         onClick={() => setMethod('linkAccount')}
                         className={BTN_GHOST}
                    >
                         <Smartphone aria-hidden className="size-4" />
                         {copy.account}
                    </button>
               </div>
               {method && (
                    <LinkDialog
                         method={method}
                         plan={plan}
                         amount={amount}
                         holder={holder}
                         onClose={() => setMethod(null)}
                    />
               )}
          </section>
     )
}

function LinkDialog({
     method,
     plan,
     amount,
     holder,
     onClose,
}: {
     method: Method
     plan: string
     amount: string
     holder: string
     onClose: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.link
     const router = useRouter()
     const [started, setStarted] = useState<Started | null>(null)
     const [error, setError] = useState<string | null>(null)
     const [starting, startStart] = useTransition()
     const [answering, startAnswer] = useTransition()

     const close = () => {
          onClose()
          router.refresh()
     }

     const saved = () => {
          showCardSuccess({
               title: copy.success,
               note: interpolate(copy.successNote, { plan, amount }),
          })
          close()
     }

     const start = () =>
          startStart(async () => {
               setError(null)
               const result = await linkAutoRenew({ method })
               if (!result.ok) {
                    setError(m.errors[result.error])
                    return
               }
               if (result.method === 'linkCard' && result.web) {
                    // ABA's window is the only one over the page: ours closes, and the auto-renew
                    // card ("waiting for ABA") asks until the card is saved
                    await openCardPage(result.web)
                    close()
                    return
               }
               setStarted(result)
          })

     /**
      * ABA's card page in ABA's own window over tok-scan (its JS plugin: #aba_merchant_request →
      * aba_webservice). Only when the plugin can't load: ABA's page in this tab instead.
      */
     const openCardPage = async (web: AbaWebCheckout) => {
          try {
               await openAbaCheckout(web)
          } catch {
               toast.error(m.card.windowFailed)
               submitTopLevel(web)
          }
     }

     // Waiting for ABA (its callback, or Get token details) — not for the pretend card page
     const waiting = started !== null && !(started.method === 'linkCard' && started.fake)
     usePaymentStatus(
          async () => {
               const result = await checkAutoRenewLink()
               if (!result.ok) return false
               if (result.status === 'active') saved()
               return result.status !== 'pending'
          },
          { key: `link-${method}`, everyMs: POLL_MS, enabled: waiting },
     )

     const answer = (
          outcome: 'approved' | 'declined',
          testCard?: { type: string; last4: string },
     ) =>
          startAnswer(async () => {
               const result = await simulateAutoRenewLink(outcome, testCard)
               if (!result.ok) toast.error(m.errors[result.error])
               else if (result.status === 'active') saved()
               else {
                    toast.error(copy.declined)
                    close()
               }
          })

     return (
          <TokScanModal
               isOpen
               onOpenChange={(open) => !open && close()}
               title={method === 'linkCard' ? copy.cardTitle : copy.accountTitle}
               size="md"
          >
               <div className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
                    {!started ? (
                         <>
                              {method === 'linkCard' && (
                                   // eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG from /public
                                   <img
                                        src={PAYMENT_LOGOS.cardSchemes}
                                        alt={CARD_SCHEMES}
                                        width={108}
                                        height={14}
                                        className="h-4 w-auto"
                                   />
                              )}
                              <p className="text-sm text-ink-2">
                                   {interpolate(
                                        method === 'linkCard' ? copy.cardNote : copy.accountNote,
                                        { plan, amount },
                                   )}
                              </p>
                              <p className="rounded-xl bg-paper px-4 py-3 text-sm font-semibold text-ink">
                                   {copy.nothingNow}
                              </p>
                              {error && (
                                   <p role="alert" className="text-sm text-error">
                                        {error}
                                   </p>
                              )}
                              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                   <button type="button" onClick={close} className={BTN_GHOST}>
                                        {m.card.cancel}
                                   </button>
                                   <button
                                        type="button"
                                        disabled={starting}
                                        onClick={start}
                                        className={BTN_PAY}
                                   >
                                        {method === 'linkCard' ? copy.toCard : copy.toAccount}
                                   </button>
                              </div>
                         </>
                    ) : started.method === 'linkCard' ? (
                         started.fake ? (
                              <FakeCardPage
                                   submitLabel={copy.saveCard}
                                   saveCard
                                   holder={holder}
                                   busy={answering}
                                   onAnswer={answer}
                                   onCancel={close}
                              />
                         ) : (
                              // ABA's card page is open in ABA's window: this one waits for its token
                              <div className="space-y-4 text-center" data-testid="link-waiting">
                                   <p className="text-sm text-ink-2">{copy.inAbaWindow}</p>
                                   {started.web && (
                                        <button
                                             type="button"
                                             disabled={starting}
                                             onClick={() =>
                                                  started.web &&
                                                  startStart(() => openCardPage(started.web!))
                                             }
                                             className={BTN_PAY}
                                        >
                                             <CreditCard aria-hidden className="size-4" />
                                             {m.card.reopen}
                                        </button>
                                   )}
                                   <button type="button" onClick={close} className={BTN_GHOST}>
                                        {m.pay.close}
                                   </button>
                              </div>
                         )
                    ) : (
                         <div className="space-y-4 text-center" data-testid="link-waiting">
                              {started.fake && (
                                   <p className="flex items-start gap-2 rounded-xl bg-saffron-50 p-3 text-start text-sm text-ink">
                                        <FlaskConical
                                             aria-hidden
                                             className="mt-0.5 size-4 shrink-0 text-saffron-600"
                                        />
                                        {copy.fakeAccount}
                                   </p>
                              )}
                              <QrExpiry
                                   expiresAt={started.expiresAt}
                                   renewing={starting}
                                   onRenew={start}
                              />
                              {started.qrSvg && (
                                   <div
                                        role="img"
                                        aria-label={copy.qrLabel}
                                        className="mx-auto w-56 rounded-2xl border border-line bg-white p-4 [&_svg]:h-auto [&_svg]:w-full"
                                        // The QR is drawn on the server from ABA's QR string
                                        dangerouslySetInnerHTML={{ __html: started.qrSvg }}
                                   />
                              )}
                              <p className="text-sm text-ink-2">{copy.scan}</p>
                              {started.deeplink && (
                                   <a href={started.deeplink} className={BTN_PAY}>
                                        <Smartphone aria-hidden className="size-4" />
                                        {copy.openApp}
                                   </a>
                              )}
                              {started.fake && (
                                   <div className="grid grid-cols-2 gap-2">
                                        <button
                                             type="button"
                                             disabled={answering}
                                             onClick={() => answer('approved')}
                                             className={BTN_GHOST}
                                        >
                                             {copy.simulateApprove}
                                        </button>
                                        <button
                                             type="button"
                                             disabled={answering}
                                             onClick={() => answer('declined')}
                                             className={BTN_GHOST}
                                        >
                                             {copy.simulateDecline}
                                        </button>
                                   </div>
                              )}
                              <button type="button" onClick={close} className={BTN_GHOST}>
                                   {m.pay.close}
                              </button>
                         </div>
                    )}
               </div>
          </TokScanModal>
     )
}

/** ABA's QR and ABA Mobile link last 10 minutes: the time left, then "Show a new QR" */
function QrExpiry({
     expiresAt,
     renewing,
     onRenew,
}: {
     expiresAt: string
     renewing: boolean
     onRenew: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const left = useCountdown(expiresAt)
     if (left > 0)
          return (
               <p className="tabular text-sm font-semibold text-ink-2">
                    {interpolate(m.pay.expiresIn, { time: mmss(left) })}
               </p>
          )
     return (
          <div className="space-y-2">
               <p className="text-sm text-ink-2">{m.link.qrExpired}</p>
               <button type="button" disabled={renewing} onClick={onRenew} className={BTN_PAY}>
                    {m.link.newQr}
               </button>
          </div>
     )
}
