'use client'

import { Clock, CreditCard, Landmark, QrCode, Smartphone } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { preloadAbaCheckout } from '@/modules/payment-methods/rules'
import { Toggle } from '@/shared/components/form'
import {
     CARD_SCHEMES,
     KhqrPayCard,
     PAYMENT_LOGOS,
     PaymentMethodPicker,
     type PaymentMethodOption,
} from '@/shared/components/payment'
import { TokScanConfirmModal, TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { SUPPORT } from '@/shared/config/contact'
import { formatMoney, interpolate } from '@/shared/i18n/format'

import type { PlanMethods } from '../../logic/pay-methods'
import { cancelPlanChoice, payPlanByCard, payPlanOnline } from '../actions'
import { CardPayment, type CardStarted, openCardWindow } from './card-payment'
import { BTN_GHOST } from './ui'
import { useSettling } from './use-settling'

type Payment = { qrSvg: string; deeplink: string | null; expiresAt: string; fake: boolean }

/**
 * How the owner pays tok-scan: online with tok-scan's ABA — KHQR (any bank), ABA PAY (ABA Mobile;
 * can link the ABA account for auto-renew), card — or by bank transfer
 */
type PlanPayMethod = 'khqr' | 'abaPay' | 'card' | 'transfer'

/**
 * The invoice waiting for payment: what it is for, and how to pay it (ABA's style, the shared
 * picker) — ABA KHQR (tok-scan's own ABA account; the QR opens in a window that watches for the
 * payment), a card in ABA's own window (opened at once, ABA's order), or bank transfer. A monthly
 * plan paid by card can also renew automatically (the switch, chosen before ABA's window): the card
 * is saved at ABA (Credentials on File) and charged each month.
 * Paid → the page refreshes with the new plan.
 */
export function OpenInvoice({
     invoice,
     what,
     covers,
     abaReady,
     methods,
     bankTransfer,
     autoRenewOffered,
     holder,
}: {
     invoice: { id: number; number: string; amount: number }
     /** "Growth · Monthly · invoice TS-2612-0001" */
     what: string
     /** "Covers 12 Dec 2026 – 12 Jan 2027" */
     covers: string
     abaReady: boolean
     /** The ways to pay tok-scan switched on (console → Payment methods): the others are hidden */
     methods: PlanMethods
     /** tok-scan's bank details (console → Payment gateways), or none: contact the team */
     bankTransfer: string | null
     /** A monthly plan at its full price: paying by card can turn auto-renew on */
     autoRenewOffered: boolean
     /** The owner's name (the fake bank's pretend card window only) */
     holder: string
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.open
     const router = useRouter()
     const [payment, setPayment] = useState<Payment | null>(null)
     const [card, setCard] = useState<CardStarted | null>(null)
     // Chosen here, before ABA's window: ABA then shows "Save card for future payments" ticked
     const [autoRenew, setAutoRenew] = useState(false)
     const [showTransfer, setShowTransfer] = useState(!abaReady)
     const [picking, setPicking] = useState<PlanPayMethod | null>(null)
     const [, startOpen] = useTransition()
     const [cancelling, startCancel] = useTransition()
     const amount = formatMoney(invoice.amount, 'USD', { cents: true })
     useEffect(() => {
          if (abaReady) preloadAbaCheckout()
     }, [abaReady])

     const pick = (method: PlanPayMethod) => {
          if (method === 'transfer') {
               setShowTransfer(true)
               return
          }
          setPicking(method)
          if (method === 'card' || method === 'abaPay') {
               // ABA's order: the method → ABA's window at once (its card form, or ABA PAY)
               const renew = autoRenewOffered && autoRenew
               const via = method
               startOpen(async () => {
                    try {
                         const result = await payPlanByCard({
                              invoiceId: invoice.id,
                              autoRenew: renew,
                              via,
                         })
                         if (!result.ok) {
                              toast.error(m.errors[result.error])
                              router.refresh()
                              return
                         }
                         setCard({ ...result, autoRenew: renew, via })
                         if (result.web) await openCardWindow(result.web, m.card.windowFailed)
                    } finally {
                         setPicking(null)
                    }
               })
               return
          }
          startOpen(async () => {
               try {
                    const result = await payPlanOnline(invoice.id)
                    if (!result.ok) {
                         toast.error(m.errors[result.error])
                         router.refresh()
                         return
                    }
                    setPayment(result)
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

     const all: PaymentMethodOption<PlanPayMethod>[] = [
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
               id: 'abaPay',
               label: copy.abaPay,
               hint: copy.abaPayHint,
               logo: PAYMENT_LOGOS.abaPay,
               icon: Smartphone,
               badge: autoRenewOffered && autoRenew ? copy.accountSaved : undefined,
               disabled: !abaReady,
          },
          {
               id: 'card',
               label: copy.card,
               hint: copy.cardHint,
               logo: PAYMENT_LOGOS.cards,
               icon: CreditCard,
               brands: { src: PAYMENT_LOGOS.cardSchemes, alt: CARD_SCHEMES },
               badge: autoRenewOffered && autoRenew ? copy.cardSaved : undefined,
               disabled: !abaReady,
          },
          {
               id: 'transfer',
               label: copy.transferName,
               hint: copy.transferHint,
               icon: Landmark,
          },
     ]
     // Online payment off altogether: ABA's ways stay, greyed (with "pay by bank transfer"); one
     // switched off on its own is hidden
     const offered: Record<PlanPayMethod, boolean> = {
          khqr: methods.khqr,
          abaPay: methods.abaPay,
          card: methods.cards,
          transfer: true,
     }
     const options = abaReady ? all.filter((o) => offered[o.id]) : all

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
                    <CardPayment
                         invoiceId={invoice.id}
                         amount={amount}
                         amountUsd={invoice.amount}
                         holder={holder}
                         started={card}
                         onClose={() => setCard(null)}
                    />
               )}
          </section>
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
     const { buttons: simulateButtons } = useSettling(invoiceId, payment.expiresAt, onClose)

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
