'use client'

import { Loader2, Lock } from 'lucide-react'

import { cn } from '@/shared/lib/utils'

import { KhqrCode } from './khqr-code'
import { mmss, useCountdown } from './use-countdown'

/**
 * A customer-facing screen's QR (ABA's POS flow: "large enough and clearly visible"): the KHQR code
 * big in the middle, the amount, the time left and "Waiting for payment…". Presentational and
 * full-screen; the caller checks with the bank. Used by the customer display (a second monitor)
 * and the POS's full-screen view (the tablet turned to the customer). `tone` brand: on the
 * restaurant's green panel (the customer display keeps its right panel green, total or QR); the
 * KHQR card itself stays white (KHQR's guideline).
 */
export function CustomerQrScreen({
     payee,
     amount,
     qrSvg,
     expiresAt,
     copy,
     tone = 'light',
}: {
     payee: string
     amount: string
     qrSvg: string
     expiresAt: string
     copy: {
          title: string
          /** "{time}" is replaced by m:ss */
          expiresIn: string
          waiting: string
          late: string
          secured: string
     }
     /** light: on white / paper (default); brand: on the green brand panel */
     tone?: 'light' | 'brand'
}) {
     const onBrand = tone === 'brand'
     const left = useCountdown(expiresAt)
     return (
          <section className="flex min-h-full flex-col items-center justify-center gap-6 p-6 text-center *:shrink-0">
               <h1 className={cn('text-3xl font-bold', onBrand ? 'text-white' : 'text-ink')}>
                    {copy.title}
               </h1>
               <KhqrCode payee={payee} amount={amount} qrSvg={qrSvg} label={copy.title} size="lg" />
               <p
                    role="status"
                    className="flex flex-wrap items-center justify-center gap-x-2 rounded-2xl bg-saffron-50 px-4 py-2 text-lg font-medium text-ink"
               >
                    <span className="inline-flex items-center gap-2 whitespace-nowrap">
                         <Loader2 aria-hidden className="size-5 animate-spin text-saffron-600" />
                         {left > 0 ? copy.waiting : copy.late}
                    </span>
                    <span className="tabular whitespace-nowrap text-ink-2">
                         · {copy.expiresIn.replace('{time}', mmss(left))}
                    </span>
               </p>
               <p
                    className={cn(
                         'flex items-center gap-1.5 text-sm',
                         onBrand ? 'text-brand-100' : 'text-ink-3',
                    )}
               >
                    <Lock aria-hidden className="size-4" />
                    {copy.secured}
               </p>
          </section>
     )
}
