import { BellRing, ChevronLeft, CircleCheck, Plus } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import type { BillingContent } from '@/i18n/en/billing'
import { TranslationsProvider } from '@/i18n/provider'
import { getNamespace } from '@/i18n/messages'
import {
     GuestEntryNotice,
     guestEntry,
     GuestLanguageBar,
     guestMetadata,
     type GuestParams,
     type GuestSearchParams,
} from '@/modules/ordering'
import {
     abaFakeMode,
     abaIsOn,
     exchangeRateNow,
     guestChoices,
     guestPaymentsOf,
} from '@/modules/payment-methods'
import { khqrSvg } from '@/modules/tables/rules'
import type { Invoice, Payment } from '@/payload-types'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { formatMoney, formatTime, interpolate, usdToKhr } from '@/shared/i18n/format'
import { getLocaleConfig, type Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'
import { clockAtRestaurant } from '@/shared/lib/time'

import { type BillLine, billLines, type BillTotals } from '../logic/bill'
import { loadVisitBill, toBillOrder } from '../server/bill'
import { findGuestVisit } from '../server/guest-visit'
import { OnlineQrCard, OnlineWebCard } from '../online/components/pay-online'
import { findPendingCheckout } from '../online/server/checkout'
import { PaymentChoice } from './components/payment-choice'

export async function guestBillMetadata(props: {
     params: GuestParams
     searchParams: GuestSearchParams
}): Promise<Metadata> {
     return guestMetadata(props.params, props.searchParams)
}

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)
const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/**
 * /r/{org}/t/{label}/bill?k=[&v=] — the guest's bill (guide S07): every served dish of the visit,
 * the totals and ≈ Riel; "Request bill" tells the staff. Once paid (S10 + S11): "Payment
 * successful" and the receipt — only on the phone that asked for the bill (its private link `v`),
 * so the next guests at the table never see it. Updates every 10 seconds.
 */
export async function GuestBillPage({
     params,
     searchParams,
}: {
     params: GuestParams
     searchParams: GuestSearchParams
}) {
     const { payload, entry, locale, label, org, key, menuHref, ordersHref } = await guestEntry(
          params,
          searchParams,
     )
     if (entry.kind === 'notFound') notFound()
     if (entry.kind !== 'ok') {
          return (
               <GuestEntryNotice
                    kind={entry.kind}
                    organization={entry.organization}
                    locale={locale}
               />
          )
     }
     const { organization, outlet } = entry
     const scope = { organizationId: organization.id, outletId: outlet.id }
     const m = getNamespace(locale, 'billing').guest
     const link = one((await searchParams).v)
     // Picked at the cart's checkout (pay-first): it starts by itself here
     const picked = one((await searchParams).pay)

     const session = await findGuestVisit(payload, entry, link)
     const bill = session
          ? await loadVisitBill(payload, scope, session, locale, { overrideAccess: true })
          : null
     // Paid: the visit's latest invoice and its payments (the receipt; a split payment has one per
     // part) — once nothing is left to pay
     // (or, paid first, while the kitchen still has it)
     const invoice =
          bill && (bill.state === 'empty' || bill.prepaid) ? (bill.invoices[0] ?? null) : null
     const payments = invoice
          ? (
                 await payload.find({
                      collection: 'payments',
                      where: {
                           tenant: { equals: organization.id },
                           invoice: { equals: invoice.id },
                      },
                      sort: 'id',
                      pagination: false,
                      depth: 0,
                      overrideAccess: true,
                 })
            ).docs
          : []
     // Online payment (Module 4): the QR still waiting for the bank, else Pay once all is served
     const checkout = session && !invoice ? await findPendingCheckout(payload, session.id) : null
     // The guest's payment method (guide S08): what the owner switched on; KHQR / ABA Pay need ABA
     const choices =
          bill && !invoice && !checkout
               ? guestChoices(
                      guestPaymentsOf(organization),
                      await abaIsOn(payload, organization.id),
                 )
               : []
     const onlineReady = bill?.state === 'ok' && bill.payTotals.total > 0
     const requestedWith =
          bill?.session.status === 'awaiting_payment' ? (bill.session.billMethod ?? null) : null
     const guestRef = { org, table: label, tableKey: key, lang: locale, link }
     const rate = await exchangeRateNow(payload, outlet)
     const languageHref = (to: Locale) =>
          `?${new URLSearchParams({ k: key, lang: to, ...(link ? { v: link } : {}) })}`

     return (
          <TranslationsProvider namespaces={['billing']}>
               <div lang={getLocaleConfig(locale).htmlLang} className="min-h-dvh bg-paper pb-28">
                    <LiveRefresh />
                    <GuestLanguageBar
                         current={locale}
                         hrefFor={languageHref}
                         label={getNamespace(locale, 'ordering').guest.language}
                    >
                         <a
                              href={ordersHref}
                              className="mr-auto inline-flex h-8 items-center gap-1 rounded-full px-2 text-xs font-semibold text-ink hover:bg-paper"
                         >
                              <ChevronLeft aria-hidden className="size-4" />
                              {m.myOrders}
                         </a>
                    </GuestLanguageBar>

                    <main className="mx-auto max-w-md space-y-4 px-4 pt-4">
                         {invoice && bill ? (
                              <Receipt
                                   m={m}
                                   paidFirst={bill.prepaid}
                                   locale={locale}
                                   restaurant={organization.name}
                                   branch={outlet.name}
                                   tableLabel={label}
                                   invoice={invoice}
                                   payments={payments}
                                   lines={billLines(
                                        bill.orders
                                             .filter((o) =>
                                                  (invoice.orders ?? []).some(
                                                       (id) => relationId(id) === o.id,
                                                  ),
                                             )
                                             .map((o) => toBillOrder(o, locale)),
                                   )}
                                   methods={getNamespace(locale, 'billing').methods}
                              />
                         ) : (
                              <section
                                   aria-labelledby="bill-title"
                                   className="rounded-3xl border border-line bg-white p-5"
                              >
                                   <h1 id="bill-title" className="text-xl font-bold text-ink">
                                        {m.title}
                                   </h1>
                                   <p className="text-sm text-ink-2">
                                        {interpolate(m.table, { label })}
                                   </p>
                                   {bill && bill.lines.length > 0 ? (
                                        <BillBody
                                             m={m}
                                             lines={bill.lines}
                                             totals={bill.totals}
                                             rate={rate}
                                        />
                                   ) : (
                                        <p className="mt-4 text-sm text-ink-2">{m.empty}</p>
                                   )}
                                   {bill?.state === 'inProgress' && (
                                        <p className="mt-4 rounded-xl bg-saffron-50 px-3 py-2 text-sm text-ink">
                                             {m.inProgress}
                                        </p>
                                   )}
                              </section>
                         )}

                         {checkout?.flow === 'web' && (
                              <OnlineWebCard
                                   {...guestRef}
                                   restaurant={organization.name}
                                   amount={money(checkout.amount)}
                                   expiresAt={checkout.expiresAt}
                              />
                         )}
                         {checkout?.flow !== 'web' && checkout?.qrString && (
                              <OnlineQrCard
                                   {...guestRef}
                                   restaurant={organization.name}
                                   amount={money(checkout.amount)}
                                   qrSvg={await khqrSvg(checkout.qrString)}
                                   // ABA's website guideline: its web checkout page; ABA Mobile's own link
                                   // only when ABA gave no page
                                   deeplink={
                                        checkout.checkoutUrl ? null : checkout.deeplink || null
                                   }
                                   pageUrl={checkout.checkoutUrl ?? null}
                                   expiresAt={checkout.expiresAt}
                                   fake={abaFakeMode()}
                              />
                         )}
                         {!invoice &&
                              !checkout &&
                              bill &&
                              bill.orders.some((o) => o.status !== 'cancelled') && (
                                   <>
                                        {bill.session.status === 'awaiting_payment' ? (
                                             <section
                                                  aria-labelledby="bill-requested"
                                                  className="rounded-3xl border border-saffron-300 bg-saffron-50 p-5"
                                             >
                                                  <h2
                                                       id="bill-requested"
                                                       className="flex items-center gap-2 font-semibold text-ink"
                                                  >
                                                       <BellRing aria-hidden className="size-4" />
                                                       {m.requested}
                                                  </h2>
                                                  <p className="mt-1 text-sm text-ink-2">
                                                       {requestedWith
                                                            ? m.requestedWith[requestedWith]
                                                            : m.requestedBody}
                                                  </p>
                                             </section>
                                        ) : null}
                                        <PaymentChoice
                                             {...guestRef}
                                             choices={choices}
                                             amount={
                                                  onlineReady ? money(bill.payTotals.total) : null
                                             }
                                             onlineReady={onlineReady}
                                             requested={requestedWith}
                                             autoPay={choices.find((c) => c === picked)}
                                        />
                                   </>
                              )}
                    </main>

                    <div className="fixed inset-x-0 bottom-0 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                         <a
                              href={menuHref}
                              className="mx-auto flex h-12 max-w-md items-center justify-center gap-2 rounded-2xl border border-line bg-white text-sm font-semibold text-ink shadow-popover hover:bg-paper"
                         >
                              <Plus aria-hidden className="size-4" />
                              {m.orderMore}
                         </a>
                    </div>
               </div>
          </TranslationsProvider>
     )
}

type GuestCopy = BillingContent['guest']

/** The dishes and totals (S07): subtotal, service charge, VAT, total and ≈ Riel @ rate */
function BillBody({
     m,
     lines,
     totals,
     rate,
}: {
     m: GuestCopy
     lines: BillLine[]
     totals: BillTotals
     rate: number
}) {
     return (
          <>
               <ul aria-label={m.items} className="mt-4 space-y-2 text-sm">
                    {lines.map((line, i) => (
                         <li key={i} className="flex gap-3">
                              <span className="tabular font-semibold text-ink">
                                   {line.quantity}×
                              </span>
                              <span className="min-w-0 flex-1 text-ink">
                                   {line.name}
                                   {line.options.length > 0 && (
                                        <span className="block text-xs text-ink-2">
                                             {line.options.join(' · ')}
                                        </span>
                                   )}
                              </span>
                              <span className="tabular text-ink-2">{money(line.amount)}</span>
                         </li>
                    ))}
               </ul>
               <dl className="tabular mt-4 space-y-1.5 border-t border-line pt-3 text-sm">
                    <div className="flex justify-between text-ink-2">
                         <dt>{m.subtotal}</dt>
                         <dd>{money(totals.subtotal)}</dd>
                    </div>
                    {totals.discount > 0 && (
                         <div className="flex justify-between text-brand-700">
                              <dt>{m.discount}</dt>
                              <dd>−{money(totals.discount)}</dd>
                         </div>
                    )}
                    <div className="flex justify-between text-ink-2">
                         <dt>{m.serviceCharge}</dt>
                         <dd>{money(totals.serviceCharge)}</dd>
                    </div>
                    <div className="flex justify-between text-ink-2">
                         <dt>{m.vat}</dt>
                         <dd>{money(totals.vat)}</dd>
                    </div>
               </dl>
               <div className="mt-3 rounded-2xl bg-brand-700 px-4 py-3 text-white">
                    <p className="flex items-baseline justify-between font-semibold">
                         {m.total}
                         <span className="tabular text-2xl font-bold">{money(totals.total)}</span>
                    </p>
                    {rate > 0 && (
                         <p className="tabular text-right text-xs text-white/80">
                              {interpolate(m.riel, {
                                   amount: formatMoney(usdToKhr(totals.total, rate), 'KHR'),
                                   rate: rate.toLocaleString('en-US'),
                              })}
                         </p>
                    )}
               </div>
          </>
     )
}

/** Paid (S10 + S11): "Payment successful", then the receipt */
function Receipt({
     m,
     locale,
     restaurant,
     branch,
     tableLabel,
     invoice,
     payments,
     lines,
     methods,
     paidFirst = false,
}: {
     m: GuestCopy
     /** Paid before the kitchen (pay-first): it is being prepared now */
     paidFirst?: boolean
     locale: Locale
     restaurant: string
     branch: string
     tableLabel: string
     invoice: Invoice
     /** One, or each part of a split payment */
     payments: Payment[]
     lines: BillLine[]
     /** The payment methods' names in the guest's language */
     methods: Record<Payment['method'], string>
}) {
     const paidAt = invoice.paidAt ?? invoice.issuedAt
     const when = `${paidAt.slice(0, 10)} · ${formatTime(clockAtRestaurant(new Date(paidAt)).time, locale)}`
     return (
          <>
               <section
                    aria-labelledby="paid-title"
                    className="rounded-3xl bg-brand-900 p-6 text-center text-white"
               >
                    <CircleCheck aria-hidden className="mx-auto size-12 text-saffron-300" />
                    <h1 id="paid-title" className="mt-2 text-xl font-bold">
                         {m.paidTitle}
                    </h1>
                    <p className="tabular mt-1 text-3xl font-bold">{money(invoice.total)}</p>
                    <p className="mt-1 text-sm text-white/80">
                         {paidFirst ? m.paidFirstBody : m.paidBody}
                    </p>
               </section>
               <section
                    aria-labelledby="receipt-title"
                    className="rounded-3xl border border-line bg-white p-5"
               >
                    <h2 id="receipt-title" className="text-center font-bold text-ink">
                         {restaurant}
                    </h2>
                    <p className="text-center text-xs text-ink-2">
                         {branch} · {m.receipt}
                    </p>
                    <dl className="mt-4 grid grid-cols-2 gap-y-1 text-sm">
                         <dt className="text-ink-2">{m.invoice}</dt>
                         <dd className="tabular text-right font-medium text-ink">
                              {invoice.number}
                         </dd>
                         <dt className="text-ink-2">{m.tableColumn}</dt>
                         <dd className="text-right text-ink">{tableLabel}</dd>
                         <dt className="text-ink-2">{m.date}</dt>
                         <dd className="tabular text-right text-ink">{when}</dd>
                    </dl>
                    <BillBody m={m} lines={lines} totals={invoice} rate={invoice.exchangeRate} />
                    {payments.length > 0 && (
                         <dl className="tabular mt-4 space-y-1.5 border-t border-dashed border-line pt-3 text-sm">
                              {payments.map((payment) => (
                                   <div key={payment.id} className="space-y-1.5">
                                        <div className="flex justify-between font-semibold text-brand-700">
                                             <dt>
                                                  {m.paid} · {methods[payment.method]}
                                             </dt>
                                             <dd>{money(payment.amount)} ✓</dd>
                                        </div>
                                        {payment.received != null && (
                                             <div className="flex justify-between text-ink-2">
                                                  <dt>{m.received}</dt>
                                                  <dd>{money(payment.received)}</dd>
                                             </div>
                                        )}
                                        {payment.change != null && payment.change > 0 && (
                                             <div className="flex justify-between text-ink-2">
                                                  <dt>{m.change}</dt>
                                                  <dd>{money(payment.change)}</dd>
                                             </div>
                                        )}
                                   </div>
                              ))}
                              {(invoice.refunded ?? 0) > 0 && (
                                   <div className="flex justify-between font-semibold text-error">
                                        <dt>{m.refunded}</dt>
                                        <dd>−{money(invoice.refunded ?? 0)}</dd>
                                   </div>
                              )}
                         </dl>
                    )}
               </section>
          </>
     )
}
