import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Fragment } from 'react'

import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { AutoPrint } from '@/shared/components/ui/auto-print'
import { PaperStyle } from '@/shared/components/ui/paper-style'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatTime, interpolate } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'

import { loadTicketsToPrint } from './data'

type Search = Promise<Record<string, string | string[] | undefined>>

/** `?ids=12,13`: the orders to print (at most 20, numbers only) */
async function idsOf(searchParams: Search): Promise<number[]> {
     const raw = (await searchParams).ids
     return String(Array.isArray(raw) ? raw[0] : (raw ?? ''))
          .split(',')
          .map(Number)
          .filter((n) => Number.isInteger(n) && n > 0)
          .slice(0, 20)
}

export async function kitchenTicketsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('ordering')
     return { title: m.kitchen.paperTitle, robots: { index: false } }
}

/**
 * /kitchen/tickets?ids= — kitchen tickets on the device's paper (80 / 58 mm, decided 2026-12-17), one after another
 * with a cut between: the table (or Takeaway / Dine-in and the guest's name) as the biggest text,
 * the order number, the time, the dishes with their choices and notes, the order's note. Printed
 * by itself (`?print=1`) when a new order reaches the POS, Kitchen display or Orders page of a
 * device that prints (Settings → Printer), or on a tap (Kitchen ticket, on an order). Who may
 * work orders or use the kitchen may print them.
 */
export async function KitchenTicketsPage({ searchParams }: { searchParams: Search }) {
     const ctx = await getOrgContext()
     if (ctx.staffMode && !ctx.member) redirect(APP_ROUTES.staffSignIn)
     if (!ctx.can.useKitchen && !ctx.can.workOrders) {
          redirect(ctx.staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)
     }
     const { m, locale } = await getTranslations('ordering')
     const copy = m.kitchen
     const print = (await searchParams).print === '1'
     const tickets = await loadTicketsToPrint(ctx, await idsOf(searchParams), locale)

     return (
          <div className="min-h-dvh bg-paper px-4 py-6 print:bg-white print:p-0">
               <PaperStyle />
               {print && tickets.length > 0 && <AutoPrint />}
               {!tickets.length && (
                    <p
                         // Nothing to print (cancelled meanwhile): the print frame goes on
                         data-print-none=""
                         className="mx-auto max-w-[var(--paper,80mm)] rounded-2xl border border-line bg-white p-4 text-sm text-ink-2"
                    >
                         {copy.paperNone}
                    </p>
               )}
               {tickets.map((t, i) => (
                    <Fragment key={t.id}>
                         {i > 0 && (
                              // A new page (a cut on a roll printer) for each ticket
                              <div className="h-4 print:h-0 print:break-after-page" />
                         )}
                         <article
                              aria-label={copy.paperTitle}
                              className="mx-auto w-full max-w-[var(--paper,80mm)] bg-white p-4 text-[13px] leading-snug text-ink shadow-card print:max-w-none print:p-0 print:shadow-none"
                         >
                              <p className="text-center text-[11px] font-semibold tracking-wide uppercase">
                                   {copy.paperTitle} · {copy.source[t.source]}
                              </p>
                              <h1 className="mt-1 text-center text-2xl leading-tight font-bold">
                                   {t.table
                                        ? interpolate(copy.paperTable, { table: t.table })
                                        : [t.eatIn ? m.staff.dining : m.staff.takeaway, t.guestTag]
                                               .filter(Boolean)
                                               .join(' · ')}
                              </h1>
                              <p className="text-center">
                                   #{t.short} ·{' '}
                                   {formatTime(
                                        clockAtRestaurant(new Date(t.placedAt)).time,
                                        locale,
                                   )}
                              </p>
                              <hr className="my-2 border-t border-dashed border-ink/40" />
                              <ul className="space-y-1.5">
                                   {t.items.map((item, n) => (
                                        <li key={n}>
                                             <p className="text-[15px] font-bold">
                                                  {item.quantity} × {item.name}
                                             </p>
                                             {item.options.length > 0 && (
                                                  <p className="pl-4">{item.options.join(', ')}</p>
                                             )}
                                             {item.note && (
                                                  <p className="pl-4 italic">» {item.note}</p>
                                             )}
                                        </li>
                                   ))}
                              </ul>
                              {t.note && (
                                   <>
                                        <hr className="my-2 border-t border-dashed border-ink/40" />
                                        <p>
                                             <strong>{copy.orderNote}:</strong> {t.note}
                                        </p>
                                   </>
                              )}
                         </article>
                    </Fragment>
               ))}
          </div>
     )
}
