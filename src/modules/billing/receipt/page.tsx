import { ChevronLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDay, formatMoney, formatTime, interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'
import { clockAtRestaurant } from '@/shared/lib/time'

import { cashPair } from '../drawer/components/drawer-ui'
import { AutoPrint, PrintButton } from './components/print-controls'
import { loadReceipt } from './data'

type Params = Promise<{ number: string }>

const numberOf = async (params: Params) => decodeURIComponent((await params).number)

export async function receiptMetadata({ params }: { params: Params }): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return {
          title: interpolate(m.receipt.metaTitle, { invoice: await numberOf(params) }),
          robots: { index: false },
     }
}

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/** One line of the receipt: label left, amount right */
function Row({
     label,
     value,
     className,
}: {
     label: ReactNode
     value: ReactNode
     className?: string
}) {
     return (
          <div className={cn('flex justify-between gap-3', className)}>
               <dt>{label}</dt>
               <dd className="tabular text-right">{value}</dd>
          </div>
     )
}

const Rule = () => <hr className="my-2 border-t border-dashed border-ink/40" />

/**
 * /receipt/{INV-…} — a paid invoice's receipt, 80 mm wide for a thermal printer (guide p.14
 * "Receipt", p.28 "Print styles for invoices & 80 mm receipts"; decided 2026-12-04): the
 * restaurant, branch, address, phone and VAT TIN; invoice, date, table, cashier, orders; the dishes;
 * subtotal, discount (who authorised it), service charge, VAT, total and ≈ Riel; how it was paid,
 * cash handed over and change in $ / ៛; any refund. `?print=1` (after a payment, Paid today) prints
 * it at once. The owner, or staff who take payments or read the reports.
 */
export async function ReceiptPage({
     params,
     searchParams,
}: {
     params: Params
     searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
     const ctx = await getOrgContext()
     if (ctx.staffMode && !ctx.member) redirect(APP_ROUTES.staffSignIn)
     if (!ctx.can.processPayments && !ctx.can.viewReports) {
          redirect(ctx.staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)
     }
     const { m, locale } = await getTranslations('billing')
     const g = m.guest
     const r = m.receipt
     const number = await numberOf(params)
     const receipt = await loadReceipt(ctx, number, locale)
     const print = (await searchParams).print === '1'
     const { organization, outlet } = ctx

     const when = (iso: string) => {
          const at = new Date(iso)
          return `${formatDay(at.getTime(), locale)} · ${formatTime(clockAtRestaurant(at).time, locale)}`
     }
     const pays = receipt?.payments ?? []

     return (
          <div className="min-h-dvh bg-paper px-4 py-6 print:bg-white print:p-0">
               {/* The paper: 80 mm roll, any length */}
               <style>{'@page { size: 80mm auto; margin: 3mm; }'}</style>
               {print && receipt && <AutoPrint />}
               <nav className="mx-auto mb-4 flex w-full max-w-[80mm] items-center justify-between gap-2 print:hidden">
                    <Link
                         href={APP_ROUTES.billing}
                         className="inline-flex h-10 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-ink hover:bg-white"
                    >
                         <ChevronLeft aria-hidden className="size-4" />
                         {r.back}
                    </Link>
                    {receipt && <PrintButton label={r.print} />}
               </nav>
               {!receipt ? (
                    <p className="mx-auto max-w-[80mm] rounded-2xl border border-line bg-white p-4 text-sm text-ink-2">
                         {r.notFound}
                    </p>
               ) : (
                    <article
                         aria-label={interpolate(r.metaTitle, { invoice: receipt.number })}
                         className="mx-auto w-full max-w-[80mm] bg-white p-4 text-[12px] leading-snug text-ink shadow-card print:max-w-none print:p-0 print:shadow-none"
                    >
                         <header className="text-center">
                              <h1 className="text-base font-bold">{organization.name}</h1>
                              <p>{outlet.name}</p>
                              {outlet.address && <p>{outlet.address}</p>}
                              {outlet.phone && (
                                   <p>{interpolate(r.phone, { phone: outlet.phone })}</p>
                              )}
                              {outlet.vatTin && (
                                   <p>{interpolate(r.vatTin, { tin: outlet.vatTin })}</p>
                              )}
                              <p className="mt-1 font-semibold tracking-wide uppercase">
                                   {g.receipt}
                              </p>
                         </header>
                         <Rule />
                         <dl className="space-y-0.5">
                              <Row label={g.invoice} value={receipt.number} />
                              <Row label={g.date} value={when(receipt.paidAt)} />
                              <Row
                                   label={g.tableColumn}
                                   value={
                                        receipt.tableLabel ||
                                        [receipt.eatIn ? r.dining : r.takeaway, receipt.guestTag]
                                             .filter(Boolean)
                                             .join(' · ')
                                   }
                              />
                              <Row label={r.cashier} value={receipt.by} />
                              {receipt.orders.length > 0 && (
                                   <Row label={r.orders} value={receipt.orders.join(', ')} />
                              )}
                         </dl>
                         <Rule />
                         <ul aria-label={g.items} className="space-y-1">
                              {receipt.lines.map((line, i) => (
                                   <li key={i} className="flex gap-2">
                                        <span className="tabular w-6 shrink-0">
                                             {line.quantity}×
                                        </span>
                                        <span className="min-w-0 flex-1">
                                             {line.name}
                                             {line.options.length > 0 && (
                                                  <span className="block text-[11px] text-ink-2 print:text-ink">
                                                       {line.options.join(' · ')}
                                                  </span>
                                             )}
                                        </span>
                                        <span className="tabular shrink-0">
                                             {money(line.amount)}
                                        </span>
                                   </li>
                              ))}
                         </ul>
                         <Rule />
                         <dl className="space-y-0.5">
                              <Row label={g.subtotal} value={money(receipt.subtotal)} />
                              {receipt.discount > 0 && (
                                   <>
                                        <Row
                                             label={`${g.discount}${receipt.discountPercent ? ` ${receipt.discountPercent}%` : ''}`}
                                             value={`−${money(receipt.discount)}`}
                                        />
                                        {receipt.discountApprovedBy && (
                                             <p className="text-[11px] text-ink-2 print:text-ink">
                                                  ✓ {receipt.discountApprovedBy}
                                             </p>
                                        )}
                                   </>
                              )}
                              {receipt.serviceCharge > 0 && (
                                   <Row
                                        label={g.serviceCharge}
                                        value={money(receipt.serviceCharge)}
                                   />
                              )}
                              {receipt.vat > 0 && <Row label={g.vat} value={money(receipt.vat)} />}
                              <Row
                                   label={g.total}
                                   value={money(receipt.total)}
                                   className="pt-1 text-sm font-bold"
                              />
                              {receipt.exchangeRate > 0 && (
                                   <p className="tabular text-right text-[11px]">
                                        {interpolate(g.riel, {
                                             amount: formatMoney(receipt.totalKhr, 'KHR'),
                                             rate: receipt.exchangeRate.toLocaleString('en-US'),
                                        })}
                                   </p>
                              )}
                         </dl>
                         {pays.length > 0 && (
                              <>
                                   <Rule />
                                   <dl className="space-y-0.5">
                                        {/* One line per payment: a split payment lists each part */}
                                        {pays.map((pay, i) => (
                                             <div key={i} className="space-y-0.5">
                                                  <Row
                                                       label={`${g.paid} · ${m.methods[pay.method]}`}
                                                       value={money(pay.amount)}
                                                       className="font-semibold"
                                                  />
                                                  {pay.reference && (
                                                       <Row
                                                            label={r.reference}
                                                            value={pay.reference}
                                                       />
                                                  )}
                                                  {pay.method === 'cash' &&
                                                       pay.received !== null && (
                                                            <>
                                                                 <Row
                                                                      label={g.received}
                                                                      value={cashPair(
                                                                           pay.received,
                                                                           pay.receivedKhr,
                                                                      )}
                                                                 />
                                                                 {(pay.change > 0 ||
                                                                      pay.changeKhr > 0) && (
                                                                      <Row
                                                                           label={g.change}
                                                                           value={cashPair(
                                                                                pay.change,
                                                                                pay.changeKhr,
                                                                           )}
                                                                      />
                                                                 )}
                                                            </>
                                                       )}
                                             </div>
                                        ))}
                                        {receipt.refunded > 0 && (
                                             <Row
                                                  label={g.refunded}
                                                  value={`−${money(receipt.refunded)}`}
                                                  className="font-semibold"
                                             />
                                        )}
                                   </dl>
                              </>
                         )}
                         <Rule />
                         <footer className="text-center">
                              <p className="font-semibold">{r.thanks}</p>
                              <p className="mt-1 text-[10px] text-ink-2 print:text-ink">tok-scan</p>
                         </footer>
                    </article>
               )}
          </div>
     )
}
