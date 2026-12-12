'use client'

import { Clock, Landmark, QrCode } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { KhqrPayCard, usePaymentStatus } from '@/shared/components/payment'
import { TokScanConfirmModal, TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { SUPPORT } from '@/shared/config/contact'
import { formatMoney, interpolate } from '@/shared/i18n/format'

import { cancelPlanChoice, checkPlanPayment, payPlanOnline, simulatePlanPayment } from '../actions'
import { BTN_GHOST, BTN_PAY } from './ui'

/** How often the waiting screen asks ABA (its callback may answer first) */
const POLL_MS = 4000

type Payment = { qrSvg: string; deeplink: string | null; expiresAt: string; fake: boolean }

/**
 * The invoice waiting for payment: what it is for, Pay with ABA KHQR (tok-scan's own ABA account;
 * the QR opens in a window that watches for the payment), how to pay by bank transfer instead,
 * and Cancel. Paid → the page refreshes with the new plan.
 */
export function OpenInvoice({
     invoice,
     what,
     covers,
     abaReady,
     bankTransfer,
}: {
     invoice: { id: number; number: string; amount: number }
     /** "Growth · Monthly · invoice TS-2612-0001" */
     what: string
     /** "Covers 12 Dec 2026 – 12 Jan 2027" */
     covers: string
     abaReady: boolean
     /** tok-scan's bank details (TOKSCAN_BANK_TRANSFER), or none: contact the team */
     bankTransfer: string | null
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.open
     const router = useRouter()
     const [payment, setPayment] = useState<Payment | null>(null)
     const [opening, startOpen] = useTransition()
     const [cancelling, startCancel] = useTransition()
     const amount = formatMoney(invoice.amount, 'USD', { cents: true })

     const pay = () =>
          startOpen(async () => {
               const result = await payPlanOnline(invoice.id)
               if (!result.ok) {
                    toast.error(m.errors[result.error])
                    router.refresh()
                    return
               }
               setPayment(result)
          })

     const cancel = () =>
          startCancel(async () => {
               const result = await cancelPlanChoice(invoice.id)
               if (result.ok) toast.success(copy.cancelled)
               else toast.error(m.errors[result.error])
               router.refresh()
          })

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

               <div className="flex flex-wrap gap-2">
                    {abaReady ? (
                         <button type="button" onClick={pay} disabled={opening} className={BTN_PAY}>
                              <QrCode aria-hidden className="size-4" />
                              {interpolate(copy.payAba, { amount })}
                         </button>
                    ) : (
                         <p className="text-sm text-ink-2">{copy.abaOff}</p>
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

               <div className="flex gap-3 rounded-xl bg-white px-4 py-3 text-sm text-ink-2">
                    <Landmark aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-700" />
                    <div>
                         <p className="font-semibold text-ink">{copy.transferTitle}</p>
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
          { key: payment.expiresAt, everyMs: POLL_MS },
     )

     const simulate = (outcome: 'approved' | 'declined') =>
          startSimulate(async () => {
               const result = await simulatePlanPayment(invoiceId, outcome)
               if (!result.ok) toast.error(m.errors[result.error])
               else if (outcome === 'declined') toast.error(copy.declined)
               else settled(result.status)
          })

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
                         {payment.fake && (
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
                         )}
                    </KhqrPayCard>
               </div>
          </TokScanModal>
     )
}
