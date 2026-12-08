'use client'

import { Maximize, MonitorSmartphone, QrCode, X } from 'lucide-react'
import { useRef, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { CustomerQrScreen, KhqrPayCard, usePaymentStatus } from '@/shared/components/payment'
import { toast } from '@/shared/components/toast'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { tillCode, useFeedPart } from '@/shared/lib/use-customer-feed'
import { cn } from '@/shared/lib/utils'

import { openCustomerDisplay } from '../../display/open-display'
import {
     cancelCounterQr,
     type CounterQr,
     type CounterQrStatus,
     checkCounterQr,
     simulateCounterQr,
     startCounterQr,
} from '../qr-actions'

/** How often the POS asks ABA (its pushback may answer first) */
const POLL_MS = 3000

/**
 * KHQR on the POS with ABA PayWay on (ABA's POS flow, decided 2026-12-08): "Show ABA QR · $X" asks
 * ABA for a QR for the bill; it shows here (the shared KhqrPayCard), full screen for a tablet
 * turned to the customer (the shared CustomerQrScreen) and on the customer display. Asks every few
 * seconds: paid → `onPaid` (Paid · Print receipt); declined / ran out → back to "Show ABA QR"
 * for a new one. Cancel QR closes it at ABA. Local testing (fake ABA): Simulate payment / decline.
 */
export function CounterQrPanel({
     sessionId,
     amount,
     payee,
     fake,
     onPaid,
}: {
     sessionId: number
     amount: number
     /** Who is paid, on the code ("MAHOB KITCHEN") */
     payee: string
     /** Local testing (fake ABA) */
     fake: boolean
     onPaid: (invoice: string) => void
}) {
     const { m } = useTranslations('billing')
     const copy = m.counterQr
     const [qr, setQr] = useState<CounterQr | null>(null)
     // The customer display shows this QR (it asks the server for it by its reference)
     useFeedPart('paying', qr?.tranId ?? null)
     // Full screen: the browser's own (above everything, even this dialog); else an overlay
     const screen = useRef<HTMLDivElement>(null)
     const [fullScreen, setFullScreen] = useState(false)
     const enterFullScreen = () => {
          const el = screen.current
          if (el?.requestFullscreen) el.requestFullscreen().catch(() => setFullScreen(true))
          else setFullScreen(true)
     }
     const exitFullScreen = () => {
          if (document.fullscreenElement) void document.exitFullscreen()
          setFullScreen(false)
     }
     const [pending, startTransition] = useTransition()

     // Whatever the answer: paid → done; over another way → back to "Show ABA QR"
     const handle = (result: CounterQrStatus): boolean => {
          if (!result.ok) {
               toast.error(m.errors[result.error])
               return false
          }
          if (result.status === 'pending') return false
          exitFullScreen()
          setQr(null)
          if (result.status === 'paid' && result.invoice) onPaid(result.invoice)
          else if (result.status !== 'none' && result.status !== 'paid') {
               toast.error(copy.ended[result.status])
          }
          return true
     }

     usePaymentStatus(async () => handle(await checkCounterQr({ sessionId })), {
          key: qr?.tranId ?? 'none',
          everyMs: POLL_MS,
          enabled: qr !== null,
     })

     const show = () =>
          startTransition(async () => {
               const result = await startCounterQr({ sessionId })
               if (!result.ok) toast.error(m.errors[result.error])
               else setQr(result.qr)
          })
     const cancel = () =>
          startTransition(async () => {
               handle(await cancelCounterQr({ sessionId }))
          })
     const simulate = (outcome: 'approved' | 'declined') =>
          startTransition(async () => {
               handle(await simulateCounterQr({ sessionId }, outcome))
          })

     if (!qr) {
          return (
               <div className="space-y-2">
                    <p className="text-sm text-ink-2">{copy.hint}</p>
                    <button
                         type="button"
                         onClick={show}
                         disabled={pending || amount <= 0}
                         className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-[0.9375rem] font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                         <QrCode aria-hidden className="size-4" />
                         {pending
                              ? copy.starting
                              : interpolate(copy.show, { amount: formatMoney(amount) })}
                    </button>
               </div>
          )
     }

     const screenCopy = {
          title: m.guest.scanTitle,
          expiresIn: m.guest.expiresIn,
          waiting: copy.waiting,
          late: m.guest.lateCheck,
          secured: m.guest.secured,
     }
     return (
          <>
               <KhqrPayCard
                    payee={payee}
                    amount={formatMoney(qr.amount)}
                    qrSvg={qr.qrSvg}
                    expiresAt={qr.expiresAt}
                    deeplink={null}
                    copy={{
                         ...screenCopy,
                         dontPayTwice: copy.dontPayTwice,
                         openApp: '',
                         changeMethod: copy.cancel,
                    }}
                    onChangeMethod={cancel}
                    changing={pending}
               >
                    <div className="grid grid-cols-2 gap-2">
                         <button
                              type="button"
                              onClick={enterFullScreen}
                              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-white text-sm font-semibold text-ink hover:bg-paper"
                         >
                              <Maximize aria-hidden className="size-4" />
                              {copy.fullScreen}
                         </button>
                         <button
                              type="button"
                              onClick={() => void openCustomerDisplay(tillCode())}
                              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-white text-sm font-semibold text-ink hover:bg-paper"
                         >
                              <MonitorSmartphone aria-hidden className="size-4" />
                              {copy.customerDisplay}
                         </button>
                    </div>
                    {fake && (
                         <div className="space-y-2 rounded-2xl border border-dashed border-saffron-500 bg-saffron-50 p-3">
                              <p className="text-center text-xs font-semibold text-ink">
                                   {m.guest.fakeTitle}
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                   <button
                                        type="button"
                                        disabled={pending}
                                        onClick={() => simulate('approved')}
                                        className="h-10 rounded-xl bg-brand-700 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                                   >
                                        {m.guest.fakePay}
                                   </button>
                                   <button
                                        type="button"
                                        disabled={pending}
                                        onClick={() => simulate('declined')}
                                        className="h-10 rounded-xl border border-line bg-white text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"
                                   >
                                        {m.guest.fakeDecline}
                                   </button>
                              </div>
                         </div>
                    )}
               </KhqrPayCard>
               {/* The tablet turned to the customer: the QR, nothing else */}
               <div
                    ref={screen}
                    className={cn(
                         'bg-paper [&:fullscreen]:block [&:fullscreen]:overflow-auto',
                         fullScreen ? 'fixed inset-0 z-[100] overflow-auto' : 'hidden',
                    )}
               >
                    <button
                         type="button"
                         onClick={exitFullScreen}
                         className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-ink shadow-card"
                    >
                         <X aria-hidden className="size-4" />
                         {copy.closeFullScreen}
                    </button>
                    <CustomerQrScreen
                         payee={payee}
                         amount={formatMoney(qr.amount)}
                         qrSvg={qr.qrSvg}
                         expiresAt={qr.expiresAt}
                         copy={screenCopy}
                    />
               </div>
          </>
     )
}
