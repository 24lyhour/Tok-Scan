'use client'

import { Loader2, Lock, QrCode, Smartphone } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import { cancelOnlinePayment, checkOnlinePayment, startOnlinePayment } from '../actions'

/** The table's QR link and this phone's bill link — what every online action needs */
type GuestRef = { org: string; table: string; tableKey: string; lang: string; link?: string }

const refOf = ({ org, table, tableKey, link }: GuestRef) => ({ org, table, key: tableKey, v: link })

/** How often the waiting screen asks the bank (ABA's callback may answer first) */
const POLL_MS = 4000

/**
 * "Pay $30.67 · KHQR / ABA" (saffron, guide S08 simplified — Module 4): asks ABA for a QR code,
 * then shows the bill with this phone's private link (where the QR card and, once paid, the
 * receipt show).
 */
export function PayOnlineButton({ amount, ...ref }: GuestRef & { amount: string }) {
     const { m } = useTranslations('billing')
     const router = useRouter()
     const [pending, startTransition] = useTransition()
     return (
          <div className="space-y-2">
               <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                         startTransition(async () => {
                              const result = await startOnlinePayment(refOf(ref))
                              if (!result.ok) {
                                   toast.error(m.errors[result.error])
                                   return
                              }
                              router.replace(
                                   `?${new URLSearchParams({ k: ref.tableKey, lang: ref.lang, v: result.link })}`,
                              )
                              router.refresh()
                         })
                    }
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-saffron-500 text-[0.9375rem] font-semibold text-ink hover:bg-saffron-600 disabled:opacity-60"
               >
                    {pending ? (
                         <Loader2 aria-hidden className="size-4 animate-spin" />
                    ) : (
                         <QrCode aria-hidden className="size-4" />
                    )}
                    {interpolate(m.guest.payOnline, { amount })}
               </button>
               <p className="text-center text-xs text-ink-2">{m.guest.payOnlineHint}</p>
          </div>
     )
}

const mmss = (ms: number) => {
     const s = Math.max(0, Math.ceil(ms / 1000))
     return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * The QR payment card (guide S09): KHQR with the amount, a countdown, Open in ABA Mobile, "Waiting
 * for payment…". Asks every few seconds whether the bank confirmed; the page then shows Payment
 * successful and the receipt. Change method gives the QR up (after one last check with ABA).
 */
export function OnlineQrCard({
     restaurant,
     amount,
     qrSvg,
     deeplink,
     expiresAt,
     ...ref
}: GuestRef & {
     restaurant: string
     amount: string
     /** The KHQR code, drawn on the server */
     qrSvg: string
     deeplink: string | null
     expiresAt: string
}) {
     const { m } = useTranslations('billing')
     const router = useRouter()
     const [now, setNow] = useState(() => Date.now())
     const [changing, startChange] = useTransition()
     const left = new Date(expiresAt).getTime() - now

     useEffect(() => {
          const tick = setInterval(() => setNow(Date.now()), 1000)
          return () => clearInterval(tick)
     }, [])

     useEffect(() => {
          let stopped = false
          const poll = setInterval(async () => {
               const result = await checkOnlinePayment(refOf(ref))
               if (stopped || !result.ok || result.status === 'pending') return
               stopped = true
               clearInterval(poll)
               if (result.status === 'failed') toast.error(m.guest.failed)
               router.refresh()
          }, POLL_MS)
          return () => {
               stopped = true
               clearInterval(poll)
          }
          // eslint-disable-next-line react-hooks/exhaustive-deps -- one poll per QR
     }, [expiresAt])

     const change = () =>
          startChange(async () => {
               const result = await cancelOnlinePayment(refOf(ref))
               if (!result.ok) toast.error(m.errors[result.error])
               router.refresh()
          })

     return (
          <section
               aria-labelledby="scan-title"
               className="space-y-4 rounded-3xl border border-line bg-white p-5"
          >
               <div className="flex items-center justify-between">
                    <h2 id="scan-title" className="text-lg font-bold text-ink">
                         {m.guest.scanTitle}
                    </h2>
                    <span className="tabular rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-ink-2">
                         {left > 0 ? interpolate(m.guest.expiresIn, { time: mmss(left) }) : '0:00'}
                    </span>
               </div>

               <div className="mx-auto max-w-64 overflow-hidden rounded-2xl border border-line shadow-card">
                    <p className="bg-khqr py-2 text-center text-sm font-bold tracking-widest text-white">
                         KHQR
                    </p>
                    <div className="px-5 pt-3 pb-5">
                         <p className="truncate text-xs font-semibold text-ink-2 uppercase">
                              {restaurant}
                         </p>
                         <p className="tabular text-xl font-bold text-ink">{amount}</p>
                         <div
                              role="img"
                              aria-label={m.guest.scanTitle}
                              className="mt-3 border-t border-dashed border-line pt-3 [&_svg]:h-auto [&_svg]:w-full"
                              dangerouslySetInnerHTML={{ __html: qrSvg }}
                         />
                    </div>
               </div>

               <p
                    role="status"
                    className="mx-auto flex w-fit items-center gap-2 rounded-full bg-saffron-50 px-3 py-1.5 text-sm font-medium text-ink"
               >
                    <Loader2 aria-hidden className="size-4 animate-spin text-saffron-600" />
                    {left > 0 ? m.guest.waiting : m.guest.lateCheck}
               </p>
               <p className="text-center text-sm text-ink-2">{m.guest.dontPayTwice}</p>

               {deeplink && (
                    <a
                         href={deeplink}
                         className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-saffron-500 text-[0.9375rem] font-semibold text-ink hover:bg-saffron-600"
                    >
                         <Smartphone aria-hidden className="size-4" />
                         {m.guest.openAba}
                    </a>
               )}
               <button
                    type="button"
                    onClick={change}
                    disabled={changing}
                    className="flex h-11 w-full items-center justify-center rounded-2xl border border-line bg-white text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"
               >
                    {m.guest.changeMethod}
               </button>
               <p className="flex items-center justify-center gap-1.5 text-xs text-ink-3">
                    <Lock aria-hidden className="size-3.5" />
                    {m.guest.secured}
               </p>
          </section>
     )
}
