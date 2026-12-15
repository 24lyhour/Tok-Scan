import { Check, ChevronLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import config from '@payload-config'
import { getPayload } from 'payload'

import { getTranslations } from '@/i18n/server'
import { PLAN_LIMITS, PLAN_NAMES } from '@/modules/core'
import { qrSvg } from '@/modules/tables/rules'
import { getOrgContext, getPublicOrigin } from '@/modules/tenancy'
import { PLAN_LOOK } from '@/modules/workspace/rules'
import { Logo } from '@/shared/components/brand/logo'
import { DownloadPdfButton } from '@/shared/components/ui/download-pdf-button'
import { PrintButton } from '@/shared/components/ui/print-button'
import { ShareButton } from '@/shared/components/ui/share-button'
import { StatusPill } from '@/shared/components/ui/status-pill'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDate, formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { priceOf } from '../logic/billing'
import { loadPlanReceipt, loadSharedReceipt, type PlanReceipt } from './data'

type Params = Promise<{ number: string }>
type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** `?k=` — a shared link's key */
const keyOf = async (searchParams: SearchParams) => {
     const k = (await searchParams).k
     return typeof k === 'string' ? k : ''
}

const numberOf = async (params: Params) => decodeURIComponent((await params).number)

export async function planReceiptMetadata({ params }: { params: Params }): Promise<Metadata> {
     const { m } = await getTranslations('subscriptions')
     return {
          title: interpolate(m.receipt.metaTitle, { number: await numberOf(params) }),
          robots: { index: false },
     }
}

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/** The element "Download PDF" draws */
const RECEIPT_ID = 'plan-receipt'

/** A small capitals heading: a section's, a field's */
const EYEBROW = 'text-[0.6875rem] font-semibold tracking-[0.14em] text-ink-3 uppercase'

/** A label over its value (the receipt's header blocks) */
function Field({ label, children }: { label: string; children: ReactNode }) {
     return (
          <div className="min-w-0">
               <dt className={EYEBROW}>{label}</dt>
               <dd className="mt-1 text-sm break-words text-ink">{children}</dd>
          </div>
     )
}

/** One line of the receipt: label left, amount right (guide S11) */
function Line({
     label,
     value,
     className,
}: {
     label: ReactNode
     value: ReactNode
     className?: string
}) {
     return (
          <div className={cn('flex items-baseline justify-between gap-4', className)}>
               <dt className="min-w-0">{label}</dt>
               <dd className="tabular shrink-0 text-right">{value}</dd>
          </div>
     )
}

/** The receipt's dashed divider (guide S11) */
const Rule = () => <hr className="my-6 border-t border-dashed border-line" />

/**
 * /plan-receipt/{TS-…} — the receipt for a PAID tok-scan plan invoice, A4, in the guide's receipt
 * style (p.6 S10/S11: the amount on brand green, dashed rules, the paid line, a verify QR, a torn
 * edge): who paid (the restaurant, its owner's email), for what (plan, period, the dates it covers,
 * an upgrade's credit), how much, when and how (ABA PayWay or bank transfer, its reference).
 * "Download PDF" saves an A4 PDF file drawn by the browser; "Print" opens the print dialog (its
 * "Save as PDF" keeps the text selectable). Both keep Khmer and Chinese exactly as on screen (PDF
 * libraries break Khmer). Owner / admins in their own browser, their restaurant's invoices only —
 * "Share" gives a private link (`?k=`, logic/receipt-key.ts) that opens this one receipt for anyone,
 * without logging in; the verify QR is that link.
 */
export async function PlanReceiptPage({
     params,
     searchParams,
}: {
     params: Params
     searchParams: SearchParams
}) {
     const number = await numberOf(params)
     const key = await keyOf(searchParams)
     // A shared link: no login, this receipt only
     const shared = key !== ''
     let found: PlanReceipt | null
     if (shared) {
          found = await loadSharedReceipt(await getPayload({ config }), number, key)
     } else {
          const { payload, organization, canSetUp, staffMode } = await getOrgContext()
          if (staffMode || !canSetUp) redirect(APP_ROUTES.settingsProfile)
          found = await loadPlanReceipt(payload, organization, number)
     }
     const { m, locale } = await getTranslations('subscriptions')
     const r = m.receipt
     const date = (value: string) => formatDate(value, locale)
     // The receipt's own private link: "Share" (the owner) and the "Scan to verify" QR (everyone)
     const verifyUrl = found?.shareKey
          ? `${new URL(APP_ROUTES.planReceipt(found.invoice.number), await getPublicOrigin())}?k=${found.shareKey}`
          : null
     const shareUrl = shared ? null : verifyUrl
     const verifyQr = verifyUrl ? await qrSvg(verifyUrl) : null
     const planName = found ? PLAN_NAMES[found.invoice.plan] : ''
     const look = PLAN_LOOK[found?.invoice.plan ?? 'starter']
     const PlanIcon = look.icon
     const limits = found ? PLAN_LIMITS[found.invoice.plan] : null

     return (
          <div className="min-h-dvh bg-paper px-4 py-6 sm:py-10 print:bg-white print:p-0">
               <style>{'@page { size: A4; margin: 12mm; }'}</style>
               <nav className="mx-auto mb-4 flex w-full max-w-[210mm] flex-wrap items-center justify-between gap-2 print:hidden">
                    {shared ? (
                         <span className="text-sm font-semibold text-ink-2">{r.sharedView}</span>
                    ) : (
                         <Link
                              href={APP_ROUTES.settingsBilling}
                              className="inline-flex h-10 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-ink hover:bg-white"
                         >
                              <ChevronLeft aria-hidden className="size-4" />
                              {r.back}
                         </Link>
                    )}
                    {found && (
                         <div className="flex flex-wrap gap-2">
                              {shareUrl && (
                                   <ShareButton
                                        url={shareUrl}
                                        title={interpolate(r.metaTitle, {
                                             number: found.invoice.number,
                                        })}
                                        text={interpolate(r.shareText, {
                                             number: found.invoice.number,
                                             restaurant: found.restaurant,
                                        })}
                                        labels={{
                                             share: r.share,
                                             copied: r.copied,
                                             failed: r.copyFailed,
                                        }}
                                   />
                              )}
                              <PrintButton label={r.print} variant="outline" />
                              <DownloadPdfButton
                                   targetId={RECEIPT_ID}
                                   fileName={`${found.invoice.number}.pdf`}
                                   labels={{
                                        download: r.download,
                                        preparing: r.preparing,
                                        failed: r.pdfFailed,
                                   }}
                              />
                         </div>
                    )}
               </nav>
               {shareUrl && (
                    <p className="mx-auto mb-4 max-w-[210mm] text-xs text-ink-3 print:hidden">
                         {r.shareHint}
                    </p>
               )}
               {!found ? (
                    <p className="mx-auto max-w-[210mm] rounded-2xl border border-line bg-white p-4 text-sm text-ink-2">
                         {r.notFound}
                    </p>
               ) : (
                    // The drop shadow sits on this wrapper: the zig-zag mask would cut a box shadow
                    <div className="mx-auto w-full max-w-[210mm] drop-shadow-card print:max-w-none print:drop-shadow-none">
                         <article
                              id={RECEIPT_ID}
                              data-testid="plan-receipt"
                              aria-label={interpolate(r.metaTitle, {
                                   number: found.invoice.number,
                              })}
                              className="edge-zigzag rounded-t-2xl bg-white px-6 pt-8 pb-12 text-ink sm:px-12 sm:pt-12 print:rounded-none print:px-0 print:pt-0 print:pb-6 print:[mask:none]"
                         >
                              <header className="flex flex-wrap items-start justify-between gap-6">
                                   <Logo />
                                   <div className="text-end">
                                        <p className="text-[0.6875rem] font-semibold tracking-[0.2em] text-saffron-600 uppercase">
                                             {r.back}
                                        </p>
                                        <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight">
                                             {r.title}
                                        </h1>
                                        <p className="mt-1 font-mono text-sm font-semibold text-ink-2">
                                             {found.invoice.number}
                                        </p>
                                   </div>
                              </header>

                              {/* The amount paid, as the guide's payment success (S10) */}
                              <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-900 px-6 py-5 text-white print:[print-color-adjust:exact]">
                                   <div className="flex items-center gap-4">
                                        <span
                                             aria-hidden
                                             className="grid size-11 shrink-0 place-items-center rounded-full bg-saffron-500 text-brand-900"
                                        >
                                             <Check className="size-5" strokeWidth={3} />
                                        </span>
                                        <div>
                                             <p className="text-sm text-white/70">{r.total}</p>
                                             <p className="tabular font-heading text-3xl font-bold tracking-tight">
                                                  {money(found.invoice.amount)}
                                             </p>
                                        </div>
                                   </div>
                                   <div className="text-sm sm:text-end">
                                        <StatusPill
                                             tone="success"
                                             className="bg-white text-success"
                                        >
                                             {r.paid}
                                        </StatusPill>
                                        {found.invoice.paidAt && (
                                             <p className="mt-2 text-white/70">
                                                  {r.paidOn} {date(found.invoice.paidAt)}
                                             </p>
                                        )}
                                   </div>
                              </section>

                              <dl className="mt-8 grid gap-6 sm:grid-cols-3 print:grid-cols-3">
                                   <Field label={r.billedTo}>
                                        <span className="block font-semibold">
                                             {found.restaurant}
                                        </span>
                                        {found.ownerEmail && (
                                             <span className="block text-ink-2">
                                                  {found.ownerEmail}
                                             </span>
                                        )}
                                   </Field>
                                   <Field label={r.from}>{r.seller}</Field>
                                   <Field label={r.number}>
                                        <span className="font-mono">{found.invoice.number}</span>
                                   </Field>
                              </dl>

                              <Rule />

                              {/* What was bought: the plan, how it is billed, the dates it covers */}
                              <section aria-labelledby="receipt-subscription">
                                   <h2 id="receipt-subscription" className={EYEBROW}>
                                        {r.subscription}
                                   </h2>
                                   <div className="mt-3 rounded-2xl border border-line bg-paper p-5 print:[print-color-adjust:exact]">
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                             <span
                                                  className={cn(
                                                       'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold',
                                                       look.badge,
                                                  )}
                                             >
                                                  <PlanIcon
                                                       aria-hidden
                                                       className={cn('size-4', look.tint)}
                                                  />
                                                  {interpolate(r.planName, { plan: planName })}
                                             </span>
                                             <span className="text-sm text-ink-2">
                                                  {r.type}:{' '}
                                                  <span className="font-semibold text-ink">
                                                       {m.kinds[found.invoice.kind]}
                                                  </span>
                                             </span>
                                        </div>
                                        <dl className="mt-5 grid gap-5 sm:grid-cols-3 print:grid-cols-3">
                                             <Field label={r.billing}>
                                                  {interpolate(r.cycle[found.invoice.period], {
                                                       price: money(
                                                            priceOf(
                                                                 found.invoice.plan,
                                                                 found.invoice.period,
                                                            ),
                                                       ),
                                                  })}
                                             </Field>
                                             <Field label={r.servicePeriod}>
                                                  {date(found.invoice.periodStart)} →{' '}
                                                  {date(found.invoice.periodEnd)}
                                             </Field>
                                             {limits && (
                                                  <Field label={r.includes}>
                                                       {(
                                                            ['outlets', 'tables', 'staff'] as const
                                                       ).map((k) => (
                                                            <span key={k} className="block">
                                                                 {m.usage[k]}{' '}
                                                                 <span className="tabular font-semibold">
                                                                      {localizeDigits(
                                                                           limits[k],
                                                                           locale,
                                                                      )}
                                                                 </span>
                                                            </span>
                                                       ))}
                                                  </Field>
                                             )}
                                        </dl>
                                   </div>
                              </section>

                              <Rule />

                              <h2 className={EYEBROW}>{r.charges}</h2>
                              <dl className="mt-3 space-y-3 text-sm">
                                   <Line
                                        label={
                                             <span className="font-semibold">
                                                  {interpolate(r.line, {
                                                       plan: planName,
                                                       period: r.periodNoun[found.invoice.period],
                                                  })}
                                             </span>
                                        }
                                        value={money(found.invoice.listPrice)}
                                   />
                                   {(found.invoice.credit ?? 0) > 0 && (
                                        <Line
                                             label={r.credit}
                                             value={`−${money(found.invoice.credit ?? 0)}`}
                                             className="text-ink-2"
                                        />
                                   )}
                              </dl>

                              <Rule />

                              <dl className="space-y-2">
                                   <Line
                                        label={
                                             <span className="text-base font-bold uppercase">
                                                  {r.total} · USD
                                             </span>
                                        }
                                        value={
                                             <span
                                                  data-testid="plan-receipt-total"
                                                  className="font-heading text-2xl font-bold"
                                             >
                                                  {money(found.invoice.amount)}
                                             </span>
                                        }
                                   />
                                   {found.invoice.paidVia && (
                                        <Line
                                             label={interpolate(r.paidLine, {
                                                  via: r.via[found.invoice.paidVia],
                                             })}
                                             value={
                                                  <span className="inline-flex items-center gap-1 font-semibold text-success">
                                                       {money(found.invoice.amount)}
                                                       <Check aria-hidden className="size-4" />
                                                  </span>
                                             }
                                             className="text-sm text-ink-2"
                                        />
                                   )}
                                   {found.invoice.reference && (
                                        <Line
                                             label={r.reference}
                                             value={
                                                  <span className="font-mono">
                                                       {found.invoice.reference}
                                                  </span>
                                             }
                                             className="text-sm text-ink-2"
                                        />
                                   )}
                              </dl>

                              <Rule />

                              <footer className="flex flex-wrap items-center justify-between gap-6">
                                   {verifyQr ? (
                                        <div className="flex items-center gap-4">
                                             <div
                                                  role="img"
                                                  aria-label={r.verify}
                                                  className="size-24 shrink-0 [&_svg]:size-full"
                                                  // Drawn on the server from the receipt's own link
                                                  dangerouslySetInnerHTML={{ __html: verifyQr }}
                                             />
                                             <div className="max-w-56 text-sm">
                                                  <p className="font-semibold">{r.verify}</p>
                                                  <p className="mt-1 text-ink-2">{r.verifyNote}</p>
                                             </div>
                                        </div>
                                   ) : (
                                        <span />
                                   )}
                                   <div className="text-sm sm:text-end">
                                        <p className="font-semibold text-brand-700">{r.thanks}</p>
                                        <p className="mt-1 text-ink-2">{r.seller}</p>
                                   </div>
                              </footer>
                         </article>
                    </div>
               )}
          </div>
     )
}
