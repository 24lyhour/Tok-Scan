import { BellRing, CircleCheck, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'

import type { BillingContent } from '@/i18n/en/billing'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { DiscountButton } from '../../desk/components/discount-button'
import { VoidButton } from '../../desk/components/void-button'
import type { DeskBill } from '../../desk/data'
import { linesKey } from '../../logic/edit-bill'
import { SentLines } from './edit-bill'

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/**
 * Top of the POS ticket: whose it is (tile + name), a line under it (since when, or what a new
 * sale / free table means), Bill requested, and — on a bill — Move table and % Discount.
 */
export function TicketHeader({
     tag,
     name,
     sub,
     requested,
     discount,
     tone = 'brand',
     requestedLabel,
}: {
     /** On the tile: "T01", "TA", "+" */
     tag: ReactNode
     name: string
     sub: string
     requested?: boolean
     requestedLabel?: string
     /** The bill's buttons: Move table, % Discount */
     discount?: ReactNode
     tone?: 'brand' | 'free'
}) {
     return (
          // Narrow ticket (a laptop with the menu beside it): the name keeps its room and the bill's
          // buttons go under it, never over it
          <header className="flex flex-wrap items-start gap-3">
               <span
                    className={cn(
                         'flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold',
                         requested
                              ? 'bg-saffron-500 text-ink'
                              : tone === 'free'
                                ? 'bg-paper text-ink-2'
                                : 'bg-brand-700 text-white',
                    )}
               >
                    {tag}
               </span>
               <span className="min-w-32 flex-1">
                    <h2 id="pos-ticket" className="text-lg leading-tight font-bold text-ink">
                         {name}
                    </h2>
                    <span className="tabular block text-xs text-ink-2">{sub}</span>
                    {requested && requestedLabel && (
                         <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-saffron-100 px-2 py-0.5 text-xs font-semibold text-ink">
                              <BellRing aria-hidden className="size-3" />
                              {requestedLabel}
                         </span>
                    )}
               </span>
               {discount && (
                    <span className="ml-auto flex shrink-0 flex-wrap justify-end gap-2">
                         {discount}
                    </span>
               )}
          </header>
     )
}

/** The bill's % Discount button (who authorised it; a manager's PIN above 10 % on a staff device) */
export function TicketDiscount({ bill, staffMode }: { bill: DeskBill; staffMode: boolean }) {
     return (
          <DiscountButton
               sessionId={bill.sessionId}
               current={bill.discount}
               staffMode={staffMode}
          />
     )
}

/**
 * What was sent already (guide p.14 bill): each order not paid yet — number, status, total, Void
 * 🛡 — then the dishes, merged (2× Amok · #0147 / 0152 · $17.00). `editable` (not paid yet): − qty
 * + on each dish, then Save (decision 2026-12-04).
 */
export function TicketSent({
     bill,
     staffMode,
     copy,
     statusName,
     editable = false,
     locked = false,
}: {
     bill: DeskBill
     staffMode: boolean
     editable?: boolean
     /** An ABA payment is open for this bill: nothing can be voided meanwhile */
     locked?: boolean
     copy: BillingContent['desk']
     statusName: (status: DeskBill['orders'][number]['status']) => string
}) {
     if (bill.orders.length === 0 && bill.lines.length === 0 && bill.paid.length === 0) return null
     return (
          <div className="space-y-3">
               {/* Already paid (a guest who paid first): shown so it's clear it isn't charged again */}
               {bill.paid.length > 0 && (
                    <ul
                         aria-label={copy.paidOrders}
                         className="divide-y divide-line rounded-2xl border border-success/30 bg-success/5 text-sm"
                    >
                         {bill.paid.map((o) => (
                              <li key={o.id} className="flex items-center gap-2 px-3 py-2">
                                   <CircleCheck
                                        aria-hidden
                                        className="size-4 shrink-0 text-success"
                                   />
                                   <span className="tabular font-semibold text-ink">
                                        #{o.number.slice(-4)}
                                   </span>
                                   <span className="truncate text-xs text-brand-700">
                                        {interpolate(copy.paidOrder, { invoice: o.invoice })}
                                   </span>
                                   <span className="tabular ml-auto text-ink-2">
                                        {money(o.total)}
                                   </span>
                              </li>
                         ))}
                    </ul>
               )}
               {bill.orders.length > 0 && (
                    <ul
                         aria-label={copy.ordersTitle}
                         className="divide-y divide-line rounded-2xl border border-line text-sm"
                    >
                         {bill.orders.map((o) => (
                              <li key={o.id} className="flex items-center gap-2 py-1 pr-1 pl-3">
                                   <span className="tabular font-semibold text-ink">
                                        #{o.number.slice(-4)}
                                   </span>
                                   <span className="truncate text-xs text-ink-2">
                                        {statusName(o.status)}
                                   </span>
                                   <span className="tabular ml-auto text-ink-2">
                                        {money(o.total)}
                                   </span>
                                   {!locked && (
                                        <VoidButton
                                             orderId={o.id}
                                             number={`#${o.number.slice(-4)}`}
                                             staffMode={staffMode}
                                        />
                                   )}
                              </li>
                         ))}
                    </ul>
               )}
               {bill.lines.length > 0 && editable ? (
                    <SentLines
                         key={linesKey(bill.lines)}
                         sessionId={bill.sessionId}
                         lines={bill.lines}
                         payFirst={bill.payFirst}
                         staffMode={staffMode}
                    />
               ) : bill.lines.length > 0 ? (
                    <ul aria-label={copy.item} className="divide-y divide-line text-sm">
                         {bill.lines.map((line, i) => (
                              <li key={i} className="flex gap-2 py-2">
                                   <span className="tabular w-7 shrink-0 font-semibold text-ink">
                                        {line.quantity}×
                                   </span>
                                   <span className="min-w-0 flex-1">
                                        <span className="block text-ink">{line.name}</span>
                                        <span className="tabular block text-xs text-ink-2">
                                             {[...line.options, line.orders.join(' / ')]
                                                  .filter(Boolean)
                                                  .join(' · ')}
                                        </span>
                                   </span>
                                   <span className="tabular shrink-0 text-ink">
                                        {money(line.amount)}
                                   </span>
                              </li>
                         ))}
                    </ul>
               ) : null}
          </div>
     )
}

/**
 * The bill's totals (Subtotal → Discount, who authorised it → Service → VAT → Total ≈ Riel), then
 * what can be done now (`children`: Charge, a note, Close).
 */
export function TicketTotals({
     bill,
     rate,
     copy,
     children,
}: {
     bill: DeskBill
     rate: number
     copy: BillingContent['desk']
     children: ReactNode
}) {
     const { totals, discount } = bill
     return (
          <div className="space-y-3">
               <dl className="tabular space-y-1 border-t border-line pt-3 text-sm">
                    <div className="flex justify-between text-ink-2">
                         <dt>{copy.subtotal}</dt>
                         <dd>{money(totals.subtotal)}</dd>
                    </div>
                    {discount && (
                         <div className="flex justify-between gap-3 text-brand-700">
                              <dt className="flex flex-wrap items-center gap-x-2">
                                   {interpolate(copy.discountLine, {
                                        reason: discount.reason,
                                        percent: String(discount.percent),
                                   })}
                                   <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold">
                                        <ShieldCheck aria-hidden className="size-3" />
                                        {interpolate(copy.authorised, {
                                             name: discount.approvedBy,
                                        })}
                                   </span>
                              </dt>
                              <dd>−{money(totals.discount)}</dd>
                         </div>
                    )}
                    {totals.serviceCharge > 0 && (
                         <div className="flex justify-between text-ink-2">
                              <dt>{copy.serviceCharge}</dt>
                              <dd>{money(totals.serviceCharge)}</dd>
                         </div>
                    )}
                    <div className="flex justify-between text-ink-2">
                         <dt>{copy.vat}</dt>
                         <dd>{money(totals.vat)}</dd>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between rounded-xl bg-brand-50 px-3 py-2 text-lg font-bold text-ink">
                         <dt>{copy.total}</dt>
                         <dd className="text-right">
                              {money(totals.total)}
                              {rate > 0 && (
                                   <span className="block text-xs font-medium text-ink-2">
                                        {interpolate(copy.riel, {
                                             amount: formatMoney(
                                                  usdToKhr(totals.total, rate),
                                                  'KHR',
                                             ),
                                             rate: rate.toLocaleString('en-US'),
                                        })}
                                   </span>
                              )}
                         </dd>
                    </div>
               </dl>
               {children}
          </div>
     )
}
