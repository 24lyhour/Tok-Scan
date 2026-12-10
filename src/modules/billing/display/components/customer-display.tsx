'use client'

import { Check, Maximize } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'
import { CustomerQrScreen, usePaymentStatus } from '@/shared/components/payment'
import { formatMoney, interpolate, plural, usdToKhr } from '@/shared/i18n/format'
import type { DisplayFeed } from '@/shared/lib/customer-feed'
import { useLocalFeed } from '@/shared/lib/use-customer-feed'

import { pollCustomerDisplay } from '../actions'
import type { CustomerDisplayState } from '../data'
import { DisplayPayment } from './display-payment'
import { DisplayTicket } from './display-ticket'

/** How often the display asks the server (a tablet; the same computer gets it at once) */
const POLL_MS = 2000

const money = (n: number) => formatMoney(n, 'USD', { cents: true })

// The browser's full screen: the button hides while in it
const subscribeFull = (cb: () => void) => {
     document.addEventListener('fullscreenchange', cb)
     return () => document.removeEventListener('fullscreenchange', cb)
}
const isFull = () => document.fullscreenElement !== null

/**
 * The customer display's screen (decided 2026-12-08), first that applies:
 *   1. "Thank you": ABA confirmed the payment, or the POS shows Paid (any method);
 *   2. the order: the dishes on the left as the cashier rings them up; on the right the total, big
 *      (and in Riel) — or ABA's QR to scan while the payment waits;
 *   3. welcome, with the restaurant's logo.
 * The till's feed comes at once from a POS on this computer, and every two seconds from the server
 * (a tablet): the newest wins. The QR always comes from the server (drawn from ABA's answer).
 */
export function CustomerDisplay({
     initial,
     restaurant,
     branch,
     logoUrl,
     outlet,
     till,
}: {
     initial: CustomerDisplayState
     restaurant: string
     branch: string
     logoUrl: string | null
     /** This branch: the display follows only its tills */
     outlet: number
     /** The till it follows; none: the branch's till that changed last */
     till: string | null
}) {
     const { m, locale } = useTranslations('billing')
     const copy = m.display
     const [server, setServer] = useState(initial)
     // Never over: the display keeps asking
     usePaymentStatus(
          async () => {
               setServer(await pollCustomerDisplay(till))
               return false
          },
          { key: 'display', everyMs: POLL_MS },
     )
     const local = useLocalFeed(outlet, till)
     const feed: DisplayFeed | null =
          local && (!server.feed || local.at >= server.feed.at) ? local : server.feed
     const full = useSyncExternalStore(subscribeFull, isFull, () => false)

     // ABA's answer counts only for the payment this ticket waits for
     const payment = server.payment
     const qr = payment?.kind === 'qr' && feed?.paying === payment.key ? payment : null
     const paidTotal =
          payment?.kind === 'paid' && feed?.paying === payment.key
               ? payment.amount
               : (feed?.paid?.total ?? null)
     const lines = feed?.lines ?? []
     const totals = feed?.totals ?? null
     const count = lines.reduce((sum, l) => sum + l.quantity, 0)

     const logo = (size: string) =>
          logoUrl ? (
               // eslint-disable-next-line @next/next/no-img-element -- stored logo (local or blob storage)
               <img src={logoUrl} alt="" className={`${size} rounded-2xl object-cover`} />
          ) : null

     return (
          <main className="flex h-dvh flex-col bg-paper">
               <header className="flex items-center gap-3 px-8 py-4">
                    {logo('size-10')}
                    <p className="min-w-0 flex-1 truncate text-lg font-semibold text-ink">
                         {restaurant} <span className="font-normal text-ink-3">· {branch}</span>
                    </p>
                    {!full && (
                         <button
                              type="button"
                              onClick={() => void document.documentElement.requestFullscreen?.()}
                              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-2 hover:bg-white"
                         >
                              <Maximize aria-hidden className="size-4" />
                              {copy.fullScreen}
                         </button>
                    )}
               </header>

               {paidTotal !== null ? (
                    <section
                         role="status"
                         className="flex flex-1 flex-col items-center justify-center gap-5 px-8 pb-16 text-center"
                    >
                         <span className="flex size-32 items-center justify-center rounded-full bg-brand-700 text-white shadow-fab">
                              <Check aria-hidden strokeWidth={3} className="size-16" />
                         </span>
                         <h1 className="text-6xl font-bold text-ink">{copy.thanks}</h1>
                         <p className="tabular text-3xl text-ink-2">
                              {interpolate(copy.paid, { amount: money(paidTotal) })}
                         </p>
                         <p className="mt-4 text-xl text-ink-3">{copy.seeYou}</p>
                    </section>
               ) : lines.length > 0 || qr ? (
                    <div className="flex min-h-0 flex-1 flex-col gap-6 px-6 pb-6 lg:flex-row">
                         {lines.length > 0 && (
                              <div className="flex min-h-0 flex-1 flex-col lg:flex-3">
                                   <DisplayTicket
                                        title={feed?.title ?? ''}
                                        lines={lines}
                                        totals={totals}
                                   />
                              </div>
                         )}
                         {qr ? (
                              // The same green panel as the total: the right side never changes colour
                              <div className="flex shrink-0 flex-col rounded-3xl bg-brand-700 shadow-card *:shrink-0 lg:min-h-0 lg:min-w-104 lg:flex-2 lg:shrink lg:overflow-y-auto">
                                   <CustomerQrScreen
                                        key={qr.key}
                                        tone="brand"
                                        payee={restaurant}
                                        amount={money(qr.amount)}
                                        qrSvg={qr.qrSvg}
                                        expiresAt={qr.expiresAt}
                                        copy={{
                                             title: m.guest.scanTitle,
                                             expiresIn: m.guest.expiresIn,
                                             waiting: m.guest.waiting,
                                             late: m.guest.lateCheck,
                                             secured: m.guest.secured,
                                        }}
                                   />
                              </div>
                         ) : feed?.payment ? (
                              // The cashier is taking payment: method, cash handed over, change
                              <DisplayPayment payment={feed.payment} rate={feed.rate} />
                         ) : (
                              totals && (
                                   <aside
                                        aria-label={m.guest.total}
                                        className="flex shrink-0 flex-col justify-center gap-2 rounded-3xl bg-brand-700 px-10 py-8 text-white shadow-card lg:min-w-88 lg:flex-2"
                                   >
                                        <p className="text-2xl font-medium text-brand-100">
                                             {m.guest.total}
                                        </p>
                                        <p className="tabular text-6xl font-bold tracking-tight lg:text-7xl xl:text-8xl">
                                             {money(totals.total)}
                                        </p>
                                        {feed && feed.rate > 0 && (
                                             <p className="tabular text-2xl text-brand-100">
                                                  {interpolate(m.desk.riel, {
                                                       amount: formatMoney(
                                                            usdToKhr(totals.total, feed.rate),
                                                            'KHR',
                                                       ),
                                                       rate: feed.rate.toLocaleString('en-US'),
                                                  })}
                                             </p>
                                        )}
                                        <p className="text-lg text-brand-100 lg:mt-6">
                                             {plural(locale, count, copy.items)}
                                        </p>
                                   </aside>
                              )
                         )}
                    </div>
               ) : (
                    <section className="flex flex-1 flex-col items-center justify-center gap-4 px-8 pb-16 text-center">
                         {logo('size-28 shadow-card')}
                         <h1 className="text-6xl font-bold text-ink">{copy.welcome}</h1>
                         <p className="text-3xl text-ink-2">{restaurant}</p>
                         <p className="mt-6 max-w-md text-lg text-ink-3">{copy.idle}</p>
                    </section>
               )}
          </main>
     )
}
