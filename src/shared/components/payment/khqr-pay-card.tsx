'use client'

import { ExternalLink, Loader2, Lock, Smartphone } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

import { useInAppBrowser } from './in-app-browser'
import { KhqrCode } from './khqr-code'
import { mmss, useCountdown } from './use-countdown'

/**
 * The KHQR payment card (guide S09): the code with the payee and amount, a countdown, "Waiting for
 * payment…", Open in ABA Mobile (with ABA's QR page as its fallback, as ABA asks) and Change method. Reusable and presentational: the caller checks
 * with the bank and decides what Change method does. `children` goes above Change method (e.g. a
 * local test's Simulate buttons).
 */
export function KhqrPayCard({
     payee,
     amount,
     qrSvg,
     expiresAt,
     deeplink,
     altDeeplink = null,
     pageUrl = null,
     copy,
     onChangeMethod,
     changing = false,
     children,
}: {
     /** Who is paid ("MAHOB KITCHEN") */
     payee: string
     amount: string
     /** The KHQR code as SVG, drawn on the server */
     qrSvg: string
     expiresAt: string
     /** Opens the bank's app (ABA Mobile); none = only the code */
     deeplink: string | null
     /**
      * The bank app's link written another way (ABA's with %20 for its spaces): offered with the
      * fallbacks, once the guest tried the app and came back — sandbox and live alike
      */
     altDeeplink?: string | null
     /**
      * The bank's own QR payment page (ABA's `checkout_qr_url`), shown when the app doesn't open,
      * when the guest comes back without paying, or at once when there is no app link
      */
     pageUrl?: string | null
     copy: {
          title: string
          /** "{time}" is replaced by m:ss */
          expiresIn: string
          waiting: string
          /** The code ran out: still checking */
          late: string
          dontPayTwice: string
          openApp: string
          openPage?: string
          appDidntOpen?: string
          /** Inside an app's own browser (WebView): open the page in the phone's browser instead */
          inAppBrowser?: string
          /** The other link's label ("ABA Mobile said Invalid QR? Try again") */
          otherLink?: string
          changeMethod: string
          secured: string
     }
     onChangeMethod: () => void
     changing?: boolean
     children?: ReactNode
}) {
     const left = useCountdown(expiresAt)
     const titleId = useId()
     // ABA's guideline: never open its app link from a WebView — the QR / ABA's page instead
     const inApp = useInAppBrowser()
     const appLink = inApp ? null : deeplink
     const [showPage, setShowPage] = useState(!deeplink)
     const triedApp = useRef(false)
     const appTimer = useRef<number | undefined>(undefined)

     // Back from ABA Mobile without the page showing paid yet: offer the fallbacks
     useEffect(() => {
          if (!deeplink || (!pageUrl && !altDeeplink)) return
          const onReturn = () => {
               if (triedApp.current && document.visibilityState === 'visible') setShowPage(true)
          }
          document.addEventListener('visibilitychange', onReturn)
          return () => {
               document.removeEventListener('visibilitychange', onReturn)
               window.clearTimeout(appTimer.current)
          }
     }, [deeplink, pageUrl, altDeeplink])

     // Still on this page a moment after the tap: the app didn't open (not installed, laptop, a
     // chat app's browser blocking it)
     const openApp = () => {
          triedApp.current = true
          window.clearTimeout(appTimer.current)
          appTimer.current = window.setTimeout(() => {
               if (document.visibilityState === 'visible') setShowPage(true)
          }, 2500)
     }

     return (
          <section
               aria-labelledby={titleId}
               className="space-y-4 rounded-3xl border border-line bg-white p-5"
          >
               <div className="flex items-center justify-between">
                    <h2 id={titleId} className="text-lg font-bold text-ink">
                         {copy.title}
                    </h2>
                    <span className="tabular rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-ink-2">
                         {left > 0 ? copy.expiresIn.replace('{time}', mmss(left)) : '0:00'}
                    </span>
               </div>

               <KhqrCode payee={payee} amount={amount} qrSvg={qrSvg} label={copy.title} />

               <p
                    role="status"
                    className="mx-auto flex w-fit items-center gap-2 rounded-full bg-saffron-50 px-3 py-1.5 text-sm font-medium text-ink"
               >
                    <Loader2 aria-hidden className="size-4 animate-spin text-saffron-600" />
                    {left > 0 ? copy.waiting : copy.late}
               </p>
               <p className="text-center text-sm text-ink-2">{copy.dontPayTwice}</p>

               {inApp && deeplink && copy.inAppBrowser && (
                    <p className="rounded-2xl bg-saffron-50 px-4 py-3 text-center text-sm text-ink">
                         {copy.inAppBrowser}
                    </p>
               )}
               {appLink && (
                    <a
                         href={appLink}
                         onClick={openApp}
                         className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-saffron-500 text-[0.9375rem] font-semibold text-ink hover:bg-saffron-600"
                    >
                         <Smartphone aria-hidden className="size-4" />
                         {copy.openApp}
                    </a>
               )}
               {(showPage || inApp) &&
                    ((pageUrl && copy.openPage) || (appLink && altDeeplink && copy.otherLink)) && (
                         <div className="space-y-2">
                              {appLink && copy.appDidntOpen && (
                                   <p className="text-center text-sm text-ink-2">
                                        {copy.appDidntOpen}
                                   </p>
                              )}
                              {/* The same payment, its link written the other way */}
                              {appLink && altDeeplink && copy.otherLink && (
                                   <a
                                        href={altDeeplink}
                                        onClick={openApp}
                                        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-white text-[0.9375rem] font-semibold text-ink hover:bg-paper"
                                   >
                                        <Smartphone aria-hidden className="size-4" />
                                        {copy.otherLink}
                                   </a>
                              )}
                              {pageUrl && copy.openPage && (
                                   <a
                                        href={pageUrl}
                                        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-saffron-500 bg-saffron-50 text-[0.9375rem] font-semibold text-ink hover:bg-saffron-100"
                                   >
                                        <ExternalLink aria-hidden className="size-4" />
                                        {copy.openPage}
                                   </a>
                              )}
                         </div>
                    )}
               {children}
               <button
                    type="button"
                    onClick={onChangeMethod}
                    disabled={changing}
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
