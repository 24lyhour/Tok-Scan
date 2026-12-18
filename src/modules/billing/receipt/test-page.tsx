import { ChevronLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { PaperStyle } from '@/shared/components/ui/paper-style'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDay, formatMoney, formatTime } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'

import { PaperWidthText } from './components/device-printer-card'
import { AutoPrint, PrintButton } from './components/print-controls'
import { Row, Rule } from './components/receipt-paper'

export async function receiptTestMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.printer.testPage.heading, robots: { index: false } }
}

/**
 * /receipt/test — a short test receipt on this device's paper (80 / 58 mm) (decided 2026-12-17): the restaurant and branch as on a
 * real receipt, the time, a sample line and total, the three languages (to check the printer has
 * their fonts), then "If you can read this clearly, your printer works". `?print=1` (Print a test
 * page) prints it at once. Who may open a receipt may print it.
 */
export async function ReceiptTestPage({
     searchParams,
}: {
     searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
     const ctx = await getOrgContext()
     if (ctx.staffMode && !ctx.member) redirect(APP_ROUTES.staffSignIn)
     if (!ctx.can.processPayments && !ctx.can.viewReports) {
          redirect(ctx.staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)
     }
     const { m, locale } = await getTranslations('billing')
     const t = m.printer.testPage
     const print = (await searchParams).print === '1'
     const { organization, outlet } = ctx
     const now = new Date()
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })

     return (
          <div className="min-h-dvh bg-paper px-4 py-6 print:bg-white print:p-0">
               <PaperStyle />
               {print && <AutoPrint />}
               <nav className="mx-auto mb-4 flex w-full max-w-[var(--paper,80mm)] items-center justify-between gap-2 print:hidden">
                    <Link
                         href={APP_ROUTES.pos}
                         className="inline-flex h-10 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-ink hover:bg-white"
                    >
                         <ChevronLeft aria-hidden className="size-4" />
                         {m.receipt.back}
                    </Link>
                    <PrintButton label={m.receipt.print} />
               </nav>
               <article
                    aria-label={t.heading}
                    className="mx-auto w-full max-w-[var(--paper,80mm)] bg-white p-4 text-[12px] leading-snug text-ink shadow-card print:max-w-none print:p-0 print:shadow-none"
               >
                    <header className="text-center">
                         <h1 className="text-base font-bold">{organization.name}</h1>
                         <p>{outlet.name}</p>
                         <p className="mt-1 font-semibold tracking-wide uppercase">{t.heading}</p>
                    </header>
                    <Rule />
                    <dl className="space-y-0.5">
                         <Row
                              label={t.printedAt}
                              value={`${formatDay(now.getTime(), locale)} · ${formatTime(
                                   clockAtRestaurant(now).time,
                                   locale,
                              )}`}
                         />
                         <Row label={`2 × ${t.sample}`} value={money(3)} />
                         <Row
                              label={<strong>{t.total}</strong>}
                              value={<strong>{money(3)}</strong>}
                         />
                    </dl>
                    <Rule />
                    <p className="text-center">English · ភាសាខ្មែរ · 中文</p>
                    <p className="text-center">0123456789 $ ៛</p>
                    <Rule />
                    <p className="text-center font-semibold">{t.ok}</p>
                    <p className="mt-1 text-center text-[11px] text-ink-2 print:text-ink">
                         <PaperWidthText template={t.paper} />
                    </p>
               </article>
          </div>
     )
}
