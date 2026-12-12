'use client'

import { Clock, CreditCard, Landmark, QrCode } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import {
     type AbaWebCheckout,
     openAbaCheckout,
     preloadAbaCheckout,
} from '@/modules/payment-methods/rules'
import { Toggle } from '@/shared/components/form'
import {
     CARD_SCHEMES,
     KhqrPayCard,
     PAYMENT_LOGOS,
     PaymentMethodPicker,
     type PaymentMethodOption,
     usePaymentStatus,
} from '@/shared/components/payment'
import { TokScanConfirmModal, TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { SUPPORT } from '@/shared/config/contact'
import { formatMoney, interpolate } from '@/shared/i18n/format'

import {
     cancelPlanChoice,
     checkPlanPayment,
     payPlanByCard,
     payPlanOnline,
     simulatePlanPayment,
} from '../actions'
import { BTN_GHOST, BTN_PAY } from './ui'

/** How often the waiting screen asks ABA (its callback may answer first) */
const POLL_MS = 4000

type Payment = { qrSvg: string; deeplink: string | null; expiresAt: string; fake: boolean }
type CardPayment = { web: AbaWebCheckout | null; expiresAt: string; fake: boolean }

/** How the owner pays tok-scan: online with tok-scan's ABA (KHQR, card) or by bank transfer */
type PlanPayMethod = 'khqr' | 'card' | 'transfer'

/**
 * The invoice waiting for payment: what it is for, and how to pay it (ABA's style, the shared
 * picker) — ABA KHQR (tok-scan's own ABA account; the QR opens in a window that watches for the
 * payment), a card in ABA's own window, or bank transfer. A monthly plan paid by card can also
 * renew automatically: the card is saved at ABA (Credentials on File) and charged each month.
 * Paid → the page refreshes with the new plan.
 */
export function OpenInvoice({
     invoice,
     what,
     covers,
     abaReady,
     bankTransfer,
     autoRenewOffered,
}: {
     invoice: { id: number; number: string; amount: number }
     /** "Growth · Monthly · invoice TS-2612-0001" */
     what: string
     /** "Covers 12 Dec 2026 – 12 Jan 2027" */
     covers: string
     abaReady: boolean
     /** tok-scan's bank details (console → Payment gateways), or none: contact the team */
     bankTransfer: string | null
     /** A monthly plan at its full price: paying by card can turn auto-renew on */
     autoRenewOffered: boolean
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.open
     const router = useRouter()
     const [payment, setPayment] = useState<Payment | null>(null)
     const [card, setCard] = useState<CardPayment | null>(null)
     const [autoRenew, setAutoRenew] = useState(false)
     const [showTransfer, setShowTransfer] = useState(!abaReady)
     const [picking, setPicking] = useState<PlanPayMethod | null>(null)
     const [, startOpen] = useTransition()
     const [cancelling, startCancel] = useTransition()
     const amount = formatMoney(invoice.amount, 'USD', { cents: true })
     useEffect(() => {
          if (abaReady) preloadAbaCheckout()
     }, [abaReady])

     const openCardWindow = async (web: AbaWebCheckout) => {
          try {
               await openAbaCheckout(web, { onPaid: () => router.refresh() })
          } catch {
               toast.error(copy.cardWindowFailed)
          }
     }

     const pick = (method: PlanPayMethod) => {
          if (method === 'transfer') {
               setShowTransfer(true)
               return
          }
          setPicking(method)
          startOpen(async () => {
               try {
                    if (method === 'khqr') {
                         const result = await payPlanOnline(invoice.id)
                         if (!result.ok) {
                              toast.error(m.errors[result.error])
                              router.refresh()
                              return
                         }
                         setPayment(result)
                         return
                    }
                    const result = await payPlanByCard({
                         invoiceId: invoice.id,
                         autoRenew: autoRenewOffered && autoRenew,
                    })
                    if (!result.ok) {
                         toast.error(m.errors[result.error])
                         router.refresh()
                         return
                    }
                    setCard(result)
                    if (result.web) await openCardWindow(result.web)
               } finally {
                    setPicking(null)
               }
          })
     }

     const cancel = () =>
          startCancel(async () => {
               const result = await cancelPlanChoice(invoice.id)
               if (result.ok) toast.success(copy.cancelled)
               else toast.error(m.errors[result.error])
               router.refresh()
          })

     const savingCard = autoRenewOffered && autoRenew
     const options: PaymentMethodOption<PlanPayMethod>[] = [
          {
               id: 'khqr',
               label: copy.khqr,
               hint: copy.khqrHint,
               logo: PAYMENT_LOGOS.abaKhqr,
               icon: QrCode,
               badge: copy.fastest,
               disabled: !abaReady,
          },
          {
               id: 'card',
               label: copy.card,
               hint: copy.cardHint,
               logo: PAYMENT_LOGOS.cards,
               icon: CreditCard,
               brands: savingCard
                    ? undefined
                    : { src: PAYMENT_LOGOS.cardSchemes, alt: CARD_SCHEMES },
               badge: savingCard ? copy.cardSaved : undefined,
               disabled: !abaReady,
          },
          {
               id: 'transfer',
               label: copy.transferName,
               hint: copy.transferHint,
               icon: Landmark,
          },
     ]

     return (
          <section
               aria-labelledby="open-invoice-title"
               data-testid="open-invoice"
               className="space-y-4 rounded-2xl border border-saffron-300 bg-saffron-50/60 p-5"
          >
               <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                         <h3
                              id="open-invoice-title"
                              className="flex items-center gap-2 text-base font-semibold text-ink"
                         >
                              <Clock aria-hidden className="size-4 text-saffron-600" />
                              {copy.title}
                         </h3>
                         <p className="mt-1 text-sm text-ink-2">{what}</p>
                         <p className="text-xs text-ink-3">{covers}</p>
                    </div>
                    <p className="tabular text-2xl font-bold text-ink">{amount}</p>
               </div>

               <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <PaymentMethodPicker
                         title={copy.methods}
                         options={options}
                         onPick={pick}
                         picking={picking}
                         note={abaReady ? undefined : copy.abaOff}
                         secured={abaReady ? copy.secured : undefined}
                    />

                    <div className="space-y-4">
                         {abaReady && autoRenewOffered && (
                              <div
                                   data-testid="auto-renew-choice"
                                   className="flex items-start justify-between gap-4 rounded-2xl border border-line bg-white p-4"
                              >
                                   <div className="min-w-0">
                                        <p className="text-sm font-semibold text-ink">
                                             {copy.autoRenew}
                                        </p>
                                        <p className="mt-0.5 text-xs text-ink-3">
                                             {interpolate(copy.autoRenewHint, { amount })}
                                        </p>
                                   </div>
                                   <Toggle
                                        name="autoRenew"
                                        checked={autoRenew}
                                        onChange={setAutoRenew}
                                        label={copy.autoRenew}
                                   />
                              </div>
                         )}

                         {showTransfer && (
                              <div
                                   data-testid="bank-transfer"
                                   className="flex gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink-2"
                              >
                                   <Landmark
                                        aria-hidden
                                        className="mt-0.5 size-4 shrink-0 text-brand-700"
                                   />
                                   <div>
                                        <p className="font-semibold text-ink">
                                             {copy.transferTitle}
                                        </p>
                                        <p>
                                             {bankTransfer
                                                  ? interpolate(copy.transfer, {
                                                         details: bankTransfer,
                                                         number: invoice.number,
                                                    })
                                                  : interpolate(copy.transferContact, {
                                                         number: invoice.number,
                                                    })}{' '}
                                             {!bankTransfer && (
                                                  <a
                                                       href={SUPPORT.telegram}
                                                       target="_blank"
                                                       rel="noreferrer"
                                                       className="font-semibold text-brand-700 underline"
                                                  >
                                                       {SUPPORT.telegramHandle}
                                                  </a>
                                             )}
                                        </p>
                                   </div>
                              </div>
                         )}

                         <TokScanConfirmModal
                              title={interpolate(copy.cancelTitle, { number: invoice.number })}
                              description={copy.cancelBody}
                              trigger={<Button className={BTN_GHOST}>{copy.cancel}</Button>}
                              actions={(close) => (
                                   <>
                                        <button type="button" onClick={close} className={BTN_GHOST}>
                                             {copy.keep}
                                        </button>
                                        <button
                                             type="button"
                                             disabled={cancelling}
                                             onClick={() => {
                                                  cancel()
                                                  close()
                                             }}
                                             className="inline-flex h-10 items-center rounded-xl bg-error px-4 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                        >
                                             {copy.cancel}
                                        </button>
                                   </>
                              )}
                         />
                    </div>
               </div>

               {payment && (
                    <PayWindow
                         invoiceId={invoice.id}
                         amount={amount}
                         payment={payment}
                         onClose={() => {
                              setPayment(null)
                              router.refresh()
                         }}
                    />
               )}
               {card && (
                    <CardWindow
                         invoiceId={invoice.id}
                         amount={amount}
                         card={card}
                         onReopen={openCardWindow}
                         onClose={() => {
                              setCard(null)
                              router.refresh()
                         }}
                    />
               )}
          </section>
     )
}

/** Asks every few seconds whether ABA confirmed; local fake bank: Simulate payment / decline */
function useSettling(invoiceId: number, key: string, onClose: () => void) {
     const { m } = useTranslations('subscriptions')
     const copy = m.pay
     const [simulating, startSimulate] = useTransition()

     const settled = (status: 'paid' | 'unpaid' | 'void') => {
          if (status === 'unpaid') return false
          if (status === 'paid') toast.success(copy.paid)
          onClose()
          return true
     }

     usePaymentStatus(
          async () => {
               const result = await checkPlanPayment(invoiceId)
               return result.ok ? settled(result.status) : false
          },
          { key, everyMs: POLL_MS },
     )

     const simulate = (outcome: 'approved' | 'declined') =>
          startSimulate(async () => {
               const result = await simulatePlanPayment(invoiceId, outcome)
               if (!result.ok) toast.error(m.errors[result.error])
               else if (outcome === 'declined') toast.error(copy.declined)
               else settled(result.status)
          })

     return (
          <div className="grid grid-cols-2 gap-2">
               <button
                    type="button"
                    disabled={simulating}
                    onClick={() => simulate('approved')}
                    className={BTN_GHOST}
               >
                    {copy.simulate}
               </button>
               <button
                    type="button"
                    disabled={simulating}
                    onClick={() => simulate('declined')}
                    className={BTN_GHOST}
               >
                    {copy.decline}
               </button>
          </div>
     )
}

/** Paying by card in ABA's own window: this one only waits for ABA's answer */
function CardWindow({
     invoiceId,
     amount,
     card,
     onReopen,
     onClose,
}: {
     invoiceId: number
     amount: string
     card: CardPayment
     onReopen: (web: AbaWebCheckout) => Promise<void>
     onClose: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.pay
     const simulateButtons = useSettling(invoiceId, card.expiresAt, onClose)
     const [reopening, startReopen] = useTransition()
     const web = card.web
     return (
          <TokScanModal
               isOpen
               onOpenChange={(open) => !open && onClose()}
               title={copy.cardTitle}
               size="sm"
               hideClose
          >
               <div className="space-y-4 p-5 text-center">
                    <p className="tabular text-2xl font-bold text-ink">{amount}</p>
                    <p className="text-sm text-ink-2">
                         {card.fake ? copy.cardFake : copy.cardWaiting}
                    </p>
                    {card.fake && simulateButtons}
                    {web && (
                         <button
                              type="button"
                              disabled={reopening}
                              onClick={() => startReopen(() => onReopen(web))}
                              className={BTN_PAY}
                         >
                              <CreditCard aria-hidden className="size-4" />
                              {copy.cardReopen}
                         </button>
                    )}
                    <p className="text-xs text-ink-3">{copy.dontPayTwice}</p>
                    <button type="button" onClick={onClose} className={BTN_GHOST}>
                         {copy.close}
                    </button>
               </div>
          </TokScanModal>
     )
}

/** The KHQR in a window, asking every few seconds whether ABA confirmed it */
function PayWindow({
     invoiceId,
     amount,
     payment,
     onClose,
}: {
     invoiceId: number
     amount: string
     payment: Payment
     onClose: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.pay
     const simulateButtons = useSettling(invoiceId, payment.expiresAt, onClose)

     return (
          <TokScanModal
               isOpen
               onOpenChange={(open) => !open && onClose()}
               title={copy.title}
               size="sm"
               hideClose
          >
               <div className="p-4">
                    <KhqrPayCard
                         payee={copy.payee}
                         amount={amount}
                         qrSvg={payment.qrSvg}
                         expiresAt={payment.expiresAt}
                         deeplink={payment.deeplink}
                         copy={{
                              title: copy.title,
                              expiresIn: copy.expiresIn,
                              waiting: copy.waiting,
                              late: copy.late,
                              dontPayTwice: copy.dontPayTwice,
                              openApp: copy.openApp,
                              changeMethod: copy.close,
                              secured: copy.secured,
                         }}
                         onChangeMethod={onClose}
                    >
                         {payment.fake && simulateButtons}
                    </KhqrPayCard>
               </div>
          </TokScanModal>
     )
}
