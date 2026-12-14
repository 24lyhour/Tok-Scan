import { ChevronLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import config from '@payload-config'
import { getPayload } from 'payload'

import { getTranslations } from '@/i18n/server'
import { PLAN_NAMES } from '@/modules/core'
import { getOrgContext, getPublicOrigin } from '@/modules/tenancy'
import { Logo } from '@/shared/components/brand/logo'
import { PrintButton } from '@/shared/components/ui/print-button'
import { ShareButton } from '@/shared/components/ui/share-button'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDate, formatMoney, interpolate } from '@/shared/i18n/format'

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

/** A label over its value (the receipt's header blocks) */
function Field({ label, children }: { label: string; children: ReactNode }) {
     return (
          <div>
               <dt className="text-xs font-semibold tracking-wide text-ink-3 uppercase">{label}</dt>
               <dd className="mt-0.5 text-sm text-ink">{children}</dd>
          </div>
     )
}

/**
 * /plan-receipt/{TS-…} — the receipt for a PAID tok-scan plan invoice, A4: who paid (the
 * restaurant, its owner's email), for what (plan, period, the dates it covers, an upgrade's credit),
 * how much, when and how (ABA PayWay or bank transfer, its reference). "Print / Save as PDF" opens
 * the browser's print dialog — its PDF keeps Khmer and Chinese text exactly as on screen (PDF
 * libraries break Khmer). Owner / admins in their own browser, their restaurant's invoices only —
 * and "Share" gives a private link (`?k=`, logic/receipt-key.ts) that opens this one receipt for
 * anyone, without logging in.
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
     const shareUrl =
          !shared && found?.shareKey
               ? `${new URL(APP_ROUTES.planReceipt(found.invoice.number), await getPublicOrigin())}?k=${found.shareKey}`
               : null

     return (
          <div className="min-h-dvh bg-paper px-4 py-6 print:bg-white print:p-0">
               <style>{'@page { size: A4; margin: 16mm; }'}</style>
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
                              <PrintButton label={r.print} />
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
                    <article
                         data-testid="plan-receipt"
                         aria-label={interpolate(r.metaTitle, { number: found.invoice.number })}
                         className="mx-auto w-full max-w-[210mm] rounded-2xl bg-white p-8 text-ink shadow-card sm:p-12 print:max-w-none print:rounded-none print:p-0 print:shadow-none"
                    >
                         <header className="flex flex-wrap items-start justify-between gap-6">
                              <Logo tagline={false} />
                              <div className="text-right">
                                   <h1 className="text-2xl font-bold">{r.title}</h1>
                                   <p className="mt-1 font-mono text-sm font-semibold">
                                        {found.invoice.number}
                                   </p>
                              </div>
                         </header>

                         <dl className="mt-10 grid gap-6 sm:grid-cols-3 print:grid-cols-3">
                              <Field label={r.from}>{r.seller}</Field>
                              <Field label={r.billedTo}>
                                   <span className="block font-semibold">{found.restaurant}</span>
                                   {found.ownerEmail && (
                                        <span className="block text-ink-2">{found.ownerEmail}</span>
                                   )}
                              </Field>
                              <Field label={r.paidOn}>
                                   {found.invoice.paidAt ? date(found.invoice.paidAt) : '—'}
                              </Field>
                         </dl>

                         <table className="mt-10 w-full border-collapse text-sm">
                              <thead>
                                   <tr className="border-b border-line text-left text-xs tracking-wide text-ink-3 uppercase">
                                        <th scope="col" className="py-2 font-semibold">
                                             {r.description}
                                        </th>
                                        <th scope="col" className="py-2 text-right font-semibold">
                                             {r.amount}
                                        </th>
                                   </tr>
                              </thead>
                              <tbody>
                                   <tr className="border-b border-line align-top">
                                        <td className="py-3">
                                             <span className="block font-semibold">
                                                  {interpolate(r.item, {
                                                       plan: PLAN_NAMES[found.invoice.plan],
                                                       period: r.periods[found.invoice.period],
                                                  })}{' '}
                                                  · {m.kinds[found.invoice.kind]}
                                             </span>
                                             <span className="block text-ink-2">
                                                  {interpolate(r.covers, {
                                                       start: date(found.invoice.periodStart),
                                                       end: date(found.invoice.periodEnd),
                                                  })}
                                             </span>
                                        </td>
                                        <td className="tabular py-3 text-right">
                                             {money(found.invoice.listPrice)}
                                        </td>
                                   </tr>
                                   {(found.invoice.credit ?? 0) > 0 && (
                                        <tr className="border-b border-line">
                                             <td className="py-3 text-ink-2">{r.credit}</td>
                                             <td className="tabular py-3 text-right text-ink-2">
                                                  −{money(found.invoice.credit ?? 0)}
                                             </td>
                                        </tr>
                                   )}
                              </tbody>
                              <tfoot>
                                   <tr>
                                        <th
                                             scope="row"
                                             className="pt-4 text-left text-base font-bold"
                                        >
                                             {r.total}
                                        </th>
                                        <td
                                             data-testid="plan-receipt-total"
                                             className="tabular pt-4 text-right text-base font-bold"
                                        >
                                             {money(found.invoice.amount)}
                                        </td>
                                   </tr>
                              </tfoot>
                         </table>

                         <dl className="mt-8 grid gap-6 sm:grid-cols-3 print:grid-cols-3">
                              {found.invoice.paidVia && (
                                   <Field label={r.paidBy}>{r.via[found.invoice.paidVia]}</Field>
                              )}
                              {found.invoice.reference && (
                                   <Field label={r.reference}>{found.invoice.reference}</Field>
                              )}
                         </dl>

                         <footer className="mt-12 border-t border-line pt-4 text-center text-sm text-ink-2">
                              <p className="font-semibold text-ink">{r.thanks}</p>
                              <p className="mt-1">{r.seller}</p>
                         </footer>
                    </article>
               )}
          </div>
     )
}
