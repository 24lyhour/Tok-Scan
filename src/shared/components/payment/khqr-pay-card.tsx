'use client'

import { Loader2, Lock, Smartphone } from 'lucide-react'
import { type ReactNode, useId } from 'react'

import { KhqrCode } from './khqr-code'
import { mmss, useCountdown } from './use-countdown'

/**
 * The KHQR payment card (guide S09): the code with the payee and amount, a countdown, "Waiting for
 * payment…", Open in ABA Mobile and Change method. Reusable and presentational: the caller checks
 * with the bank and decides what Change method does. `children` goes above Change method (e.g. a
 * local test's Simulate buttons).
 */
export function KhqrPayCard({
     payee,
     amount,
     qrSvg,
     expiresAt,
     deeplink,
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
     copy: {
          title: string
          /** "{time}" is replaced by m:ss */
          expiresIn: string
          waiting: string
          /** The code ran out: still checking */
          late: string
          dontPayTwice: string
          openApp: string
          changeMethod: string
          secured: string
     }
     onChangeMethod: () => void
     changing?: boolean
     children?: ReactNode
}) {
     const left = useCountdown(expiresAt)
     const titleId = useId()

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

               {deeplink && (
                    <a
                         href={deeplink}
                         className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-saffron-500 text-[0.9375rem] font-semibold text-ink hover:bg-saffron-600"
                    >
                         <Smartphone aria-hidden className="size-4" />
                         {copy.openApp}
                    </a>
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
