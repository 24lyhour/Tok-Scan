'use client'

import { CreditCard } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { type AbaWebCheckout, openAbaCheckout } from '@/modules/payment-methods/rules'
import { TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import { submitTopLevel } from './aba-form'
import { showCardSuccess } from './card-success'
import { FakeCardPage } from './fake-card-page'
import { BTN_GHOST, BTN_PAY } from './ui'
import { useSettling } from './use-settling'

/** A card payment started on the server: ABA's signed form (none with the fake bank) */
export type CardStarted = {
     web: AbaWebCheckout | null
     expiresAt: string
     fake: boolean
     autoRenew: boolean
     /** ABA's card window, or ABA PAY */
     via: 'card' | 'abaPay'
}

/**
 * ABA's card window (its JS plugin, ABA's guide: #aba_merchant_request → aba_webservice): ABA's
 * "Credit/Debit Card" — card number, expiry, CVV, "Save card for future payments" when auto-renew
 * was chosen, Pay, then the bank's 3-D Secure code. tok-scan never sees the card. Only when the
 * plugin can't load: ABA's page in this tab (never in a frame).
 */
export async function openCardWindow(web: AbaWebCheckout, failed: string) {
     try {
          await openAbaCheckout(web)
     } catch {
          toast.error(failed)
          submitTopLevel(web)
     }
}

/**
 * Paying the plan by card, in ABA's order: the owner picked Credit/Debit Card → ABA's window (open
 * now, the only window over the page) → paid → "Payment successful". Meanwhile a line on the invoice
 * waits for ABA (asking every few seconds). Local fake bank only: a pretend ABA card window in a
 * dialog.
 */
export function CardPayment({
     invoiceId,
     amount,
     amountUsd,
     holder,
     started,
     onClose,
}: {
     invoiceId: number
     /** "$49.00" */
     amount: string
     amountUsd: number
     /** The owner's name (the pretend window only) */
     holder: string
     started: CardStarted
     onClose: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.card
     const router = useRouter()

     const close = () => {
          onClose()
          router.refresh()
     }

     // Paid: "Payment successful" (its own dialog — the invoice leaves the page now)
     const done = () => {
          showCardSuccess({
               title: copy.success,
               amount,
               note: !started.autoRenew
                    ? copy.successNote
                    : started.via === 'abaPay'
                      ? copy.successAutoRenewAccount
                      : copy.successAutoRenew,
          })
          close()
     }

     // Real ABA: ABA's window is the only one over the page (ABA's guide) — no dialog of ours,
     // only a line on the invoice while tok-scan waits for ABA's answer
     if (!started.fake)
          return (
               <AbaWaiting
                    invoiceId={invoiceId}
                    expiresAt={started.expiresAt}
                    web={started.web}
                    onDone={done}
                    onCancel={close}
               />
          )

     // Local fake bank only: ABA PAY answered here (ABA Mobile's approval, simulated)
     if (started.via === 'abaPay')
          return (
               <TokScanModal
                    isOpen
                    onOpenChange={(open) => !open && close()}
                    title={copy.abaPayTitle}
                    size="sm"
               >
                    <FakeAbaPay
                         invoiceId={invoiceId}
                         amount={amount}
                         expiresAt={started.expiresAt}
                         onDone={done}
                    />
               </TokScanModal>
          )

     // Local fake bank only: the pretend ABA card window, in a dialog
     return (
          <TokScanModal
               isOpen
               onOpenChange={(open) => !open && close()}
               title={copy.title}
               size="md"
          >
               <div className="px-5 pb-5 sm:px-6 sm:pb-6">
                    <FakeCardPayment
                         invoiceId={invoiceId}
                         amount={amount}
                         amountUsd={amountUsd}
                         expiresAt={started.expiresAt}
                         saveCard={started.autoRenew}
                         holder={holder}
                         onDone={done}
                         onCancel={close}
                    />
               </div>
          </TokScanModal>
     )
}

/** ABA's window is open: a line on the invoice (not a dialog) waits for ABA's answer */
function AbaWaiting({
     invoiceId,
     expiresAt,
     web,
     onDone,
     onCancel,
}: {
     invoiceId: number
     expiresAt: string
     web: AbaWebCheckout | null
     onDone: () => void
     onCancel: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.card
     useSettling(invoiceId, expiresAt, onDone, true)
     const [reopening, startReopen] = useTransition()
     return (
          <div
               role="status"
               data-testid="card-waiting"
               className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3"
          >
               <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{copy.waiting}</p>
                    <p className="text-xs text-ink-3">{m.pay.dontPayTwice}</p>
               </div>
               <div className="flex flex-wrap gap-2">
                    {web && (
                         <button
                              type="button"
                              disabled={reopening}
                              onClick={() =>
                                   startReopen(() => openCardWindow(web, copy.windowFailed))
                              }
                              className={BTN_PAY}
                         >
                              <CreditCard aria-hidden className="size-4" />
                              {copy.reopen}
                         </button>
                    )}
                    <button type="button" onClick={onCancel} className={BTN_GHOST}>
                         {m.pay.close}
                    </button>
               </div>
          </div>
     )
}

/** Local fake bank: the pretend ABA card window answers for ABA */
function FakeCardPayment({
     invoiceId,
     amount,
     amountUsd,
     expiresAt,
     saveCard,
     holder,
     onDone,
     onCancel,
}: {
     invoiceId: number
     amount: string
     amountUsd: number
     expiresAt: string
     saveCard: boolean
     holder: string
     onDone: () => void
     onCancel: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const { simulate, simulating } = useSettling(invoiceId, expiresAt, onDone, true)
     return (
          <FakeCardPage
               submitLabel={interpolate(m.card.fake.pay, { amount })}
               amountUsd={amountUsd}
               expiresAt={expiresAt}
               saveCard={saveCard}
               holder={holder}
               busy={simulating}
               onAnswer={simulate}
               onCancel={onCancel}
          />
     )
}

/** Local fake bank: ABA PAY's approval in ABA Mobile, simulated (an ABA account ending 2222) */
function FakeAbaPay({
     invoiceId,
     amount,
     expiresAt,
     onDone,
}: {
     invoiceId: number
     amount: string
     expiresAt: string
     onDone: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const { simulate, simulating } = useSettling(invoiceId, expiresAt, onDone, true)
     const account = { type: 'ABA ACCOUNT', last4: '2222' }
     return (
          <div
               className="space-y-4 px-5 pb-5 text-center sm:px-6 sm:pb-6"
               data-testid="test-aba-pay"
          >
               <p className="rounded-xl bg-saffron-50 p-3 text-sm text-ink">
                    {m.card.fake.abaPayBanner}
               </p>
               <p className="tabular text-2xl font-bold text-ink">{amount}</p>
               <div className="grid grid-cols-2 gap-2">
                    <button
                         type="button"
                         disabled={simulating}
                         onClick={() => simulate('approved', account)}
                         className={BTN_PAY}
                    >
                         {m.pay.simulate}
                    </button>
                    <button
                         type="button"
                         disabled={simulating}
                         onClick={() => simulate('declined')}
                         className={BTN_GHOST}
                    >
                         {m.pay.decline}
                    </button>
               </div>
          </div>
     )
}
