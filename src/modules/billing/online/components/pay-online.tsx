'use client'

import { Loader2, Lock, Smartphone } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useId, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import {
     type AbaWebCheckout,
     openAbaCheckout,
     preloadAbaCheckout,
} from '@/modules/payment-methods/rules'
import { KhqrPayCard, mmss, useCountdown, usePaymentStatus } from '@/shared/components/payment'
import { toast } from '@/shared/components/toast'

import {
     cancelOnlinePayment,
     checkOnlinePayment,
     simulateOnlinePayment,
     startOnlinePayment,
} from '../actions'

/** The table's QR link and this phone's bill link — what every online action needs */
export type GuestRef = { org: string; table: string; tableKey: string; lang: string; link?: string }

export const refOf = ({ org, table, tableKey, lang, link }: GuestRef) => ({
     org,
     table,
     key: tableKey,
     lang,
     v: link,
})

/** How often the waiting screen asks the bank (ABA's callback may answer first) */
const POLL_MS = 4000

/**
 * The guest's QR payment (guide S09) around the reusable KhqrPayCard: asks every few seconds
 * whether the bank confirmed — the page then shows Payment successful and the receipt. Change
 * method gives the QR up (after one last check with ABA). Local testing (fake ABA): Simulate
 * payment / decline.
 */
export function OnlineQrCard({
     restaurant,
     amount,
     qrSvg,
     deeplink,
     pageUrl = null,
     expiresAt,
     fake = false,
     ...ref
}: GuestRef & {
     restaurant: string
     amount: string
     /** The KHQR code, drawn on the server */
     qrSvg: string
     deeplink: string | null
     /** ABA's web checkout page (`checkout_qr_url`): the guest's way to pay on a phone */
     pageUrl?: string | null
     expiresAt: string
     /** Local testing (fake ABA): show Simulate payment / decline */
     fake?: boolean
}) {
     const { m } = useTranslations('billing')
     const copy = m.guest
     const router = useRouter()
     const [changing, startChange] = useTransition()
     const [simulating, startSimulate] = useTransition()

     usePaymentStatus(
          async () => {
               const result = await checkOnlinePayment(refOf(ref))
               if (!result.ok || result.status === 'pending') return false
               if (result.status === 'failed') toast.error(copy.failed)
               router.refresh()
               return true
          },
          { key: expiresAt, everyMs: POLL_MS },
     )

     const simulate = (outcome: 'approved' | 'declined') =>
          startSimulate(async () => {
               const result = await simulateOnlinePayment(refOf(ref), outcome)
               if (!result.ok) toast.error(m.errors[result.error])
               else if (result.status === 'failed') toast.error(copy.failed)
               router.refresh()
          })

     const change = () =>
          startChange(async () => {
               const result = await cancelOnlinePayment(refOf(ref))
               if (!result.ok) toast.error(m.errors[result.error])
               router.refresh()
          })

     return (
          <KhqrPayCard
               payee={restaurant}
               amount={amount}
               qrSvg={qrSvg}
               expiresAt={expiresAt}
               deeplink={deeplink}
               pageUrl={pageUrl}
               copy={{
                    title: copy.scanTitle,
                    expiresIn: copy.expiresIn,
                    waiting: copy.waiting,
                    late: copy.lateCheck,
                    dontPayTwice: copy.dontPayTwice,
                    openApp: copy.openAba,
                    openPage: copy.openAbaPage,
                    appDidntOpen: copy.abaDidntOpen,
                    inAppBrowser: copy.inAppBrowser,
                    changeMethod: copy.changeMethod,
                    secured: copy.secured,
               }}
               onChangeMethod={change}
               changing={changing}
          >
               {fake && (
                    <div className="space-y-2 rounded-2xl border border-dashed border-saffron-500 bg-saffron-50 p-3">
                         <p className="text-center text-xs font-semibold text-ink">
                              {copy.fakeTitle}
                         </p>
                         <div className="grid grid-cols-2 gap-2">
                              <button
                                   type="button"
                                   disabled={simulating}
                                   onClick={() => simulate('approved')}
                                   className="h-10 rounded-xl bg-brand-700 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                              >
                                   {copy.fakePay}
                              </button>
                              <button
                                   type="button"
                                   disabled={simulating}
                                   onClick={() => simulate('declined')}
                                   className="h-10 rounded-xl border border-line bg-white text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"
                              >
                                   {copy.fakeDecline}
                              </button>
                         </div>
                    </div>
               )}
          </KhqrPayCard>
     )
}

/**
 * Opens ABA's checkout window (ABA's JS plugin) with the purchase the server signed — ABA Mobile
 * on a phone, ABA's QR on a computer (ABA's website guideline, decided 2026-12-10). When ABA's
 * window can't be opened, says so; the bill then offers it again. Either way the bill refreshes.
 */
export function useAbaWindow() {
     const { m } = useTranslations('billing')
     const router = useRouter()
     return useCallback(
          async (web: AbaWebCheckout) => {
               try {
                    await openAbaCheckout(web, { onPaid: () => router.refresh() })
               } catch {
                    toast.error(m.guest.abaWindowFailed)
               }
          },
          [m.guest.abaWindowFailed, router],
     )
}

/**
 * The guest paying in ABA's own window (the web flow): no QR here — the amount, the time left,
 * "finish in ABA's window", Pay with ABA KHQR (a new window, the old one given up) and Change
 * method. Asks every few seconds whether ABA confirmed, and at once when the guest comes back;
 * the page then shows Payment successful and the receipt.
 */
export function OnlineWebCard({
     restaurant,
     amount,
     expiresAt,
     ...ref
}: GuestRef & { restaurant: string; amount: string; expiresAt: string }) {
     const { m } = useTranslations('billing')
     const copy = m.guest
     const router = useRouter()
     const titleId = useId()
     const left = useCountdown(expiresAt)
     const openWindow = useAbaWindow()
     const [changing, startChange] = useTransition()
     const [opening, startOpen] = useTransition()
     useEffect(preloadAbaCheckout, [])

     usePaymentStatus(
          async () => {
               const result = await checkOnlinePayment(refOf(ref))
               if (!result.ok || result.status === 'pending') return false
               if (result.status === 'failed') toast.error(copy.failed)
               router.refresh()
               return true
          },
          { key: expiresAt, everyMs: POLL_MS },
     )

     const reopen = () =>
          startOpen(async () => {
               const result = await startOnlinePayment({ ...refOf(ref), method: 'khqr' })
               if (!result.ok) toast.error(m.errors[result.error])
               else if (result.web) await openWindow(result.web)
               router.refresh()
          })

     const change = () =>
          startChange(async () => {
               const result = await cancelOnlinePayment(refOf(ref))
               if (!result.ok) toast.error(m.errors[result.error])
               router.refresh()
          })

     return (
          <section
               aria-labelledby={titleId}
               className="space-y-4 rounded-3xl border border-line bg-white p-5"
          >
               <div className="flex items-center justify-between">
                    <h2 id={titleId} className="text-lg font-bold text-ink">
                         {copy.webTitle}
                    </h2>
                    <span className="tabular rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-ink-2">
                         {left > 0 ? copy.expiresIn.replace('{time}', mmss(left)) : '0:00'}
                    </span>
               </div>
               <div className="text-center">
                    <p className="text-sm font-semibold text-ink-2 uppercase">{restaurant}</p>
                    <p className="tabular text-3xl font-bold text-ink">{amount}</p>
               </div>
               <p
                    role="status"
                    className="mx-auto flex w-fit items-center gap-2 rounded-full bg-saffron-50 px-3 py-1.5 text-sm font-medium text-ink"
               >
                    <Loader2 aria-hidden className="size-4 animate-spin text-saffron-600" />
                    {left > 0 ? copy.waiting : copy.lateCheck}
               </p>
               <p className="text-center text-sm text-ink-2">{copy.webWaiting}</p>
               <button
                    type="button"
                    onClick={reopen}
                    disabled={opening || changing}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-saffron-500 text-[0.9375rem] font-semibold text-ink hover:bg-saffron-600 disabled:opacity-60"
               >
                    {opening ? (
                         <Loader2 aria-hidden className="size-4 animate-spin" />
                    ) : (
                         <Smartphone aria-hidden className="size-4" />
                    )}
                    {copy.openAbaPage}
               </button>
               <button
                    type="button"
                    onClick={change}
                    disabled={changing || opening}
                    className="flex h-11 w-full items-center justify-center rounded-2xl border border-line bg-white text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"
               >
                    {copy.changeMethod}
               </button>
               <p className="flex items-center justify-center gap-1.5 text-xs text-ink-3">
                    <Lock aria-hidden className="size-3.5" />
                    {copy.secured}
               </p>
          </section>
     )
}
