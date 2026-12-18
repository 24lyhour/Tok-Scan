'use client'

import type { ReactNode } from 'react'

import { useTranslations } from '@/i18n/client'
import { PaperStyle } from '@/shared/components/ui/paper-style'
import { formatDay, formatMoney, formatTime, interpolate, usdToKhr } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import { cashPair } from '../../drawer/components/drawer-ui'
import type { BillTotals } from '../../logic/bill'
import type { OfflineSnapshot } from '../../logic/offline-sale'

/** One dish on paper, in the language of the print */
export type PrintLine = {
     quantity: number
     name: string
     options: string[]
     note: string
     amount: number
}

/** The kitchen's copy of what was sent: for whom, which ticket, the dishes */
export type KitchenPrint = {
     forWho: string
     ref: string
     at: string
     lines: PrintLine[]
     note: string
     /** Dishes taken off (a "Removed" ticket: the kitchen stops making them) */
     removed?: boolean
}

/** The guest's receipt for a bill paid in cash with no internet */
export type ReceiptPrint = {
     number: string
     at: string
     forWho: string
     by: string
     lines: PrintLine[]
     totals: BillTotals
     rate: number
     cash: { received: number; receivedKhr: number; change: { usd: number; khr: number } }
}

/** What goes to the printer: the kitchen ticket, the receipt, or both (`id`: each print its own) */
export type PrintJob = { id: string; kitchen: KitchenPrint | null; receipt: ReceiptPrint | null }

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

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
 * What the printer gets with no internet (this device's paper width, like /receipt): the kitchen ticket when the
 * branch uses the Kitchen Display (its screen can't get the order now), then the guest's receipt,
 * marked offline, with its temporary number. Only printed — hidden on the screen.
 */
export function OfflinePrint({ job, snapshot }: { job: PrintJob; snapshot: OfflineSnapshot }) {
     const { m, locale } = useTranslations('billing')
     const ordering = useTranslations('ordering').m
     const g = m.guest
     const r = m.receipt
     const { kitchen, receipt } = job

     return (
          <div
               data-testid="offline-print"
               className="hidden text-[12px] leading-snug text-ink print:block"
          >
               <PaperStyle />
               {kitchen && (
                    <section
                         aria-label={m.offline.kitchenTicket}
                         className={cn(receipt && 'break-after-page')}
                    >
                         <header className="text-center">
                              <p className="text-base font-bold uppercase">
                                   {kitchen.removed
                                        ? m.offline.removedTicket
                                        : m.offline.kitchenTicket}
                              </p>
                              <p className="text-lg font-bold">{kitchen.forWho}</p>
                              <p>
                                   {kitchen.ref} ·{' '}
                                   {formatTime(
                                        clockAtRestaurant(new Date(kitchen.at)).time,
                                        locale,
                                   )}
                              </p>
                         </header>
                         <Rule />
                         <ul className="space-y-1.5 text-sm">
                              {kitchen.lines.map((line, i) => (
                                   <li key={i} className="flex gap-2">
                                        <span className="tabular w-8 shrink-0 font-bold">
                                             {line.quantity}×
                                        </span>
                                        <span className="min-w-0 flex-1 font-semibold">
                                             {line.name}
                                             {line.options.length > 0 && (
                                                  <span className="block text-[12px] font-normal">
                                                       {line.options.join(' · ')}
                                                  </span>
                                             )}
                                             {line.note && (
                                                  <span className="block text-[12px] font-normal italic">
                                                       {line.note}
                                                  </span>
                                             )}
                                        </span>
                                   </li>
                              ))}
                         </ul>
                         {kitchen.note && (
                              <>
                                   <Rule />
                                   <p className="italic">
                                        {ordering.pad.note}: {kitchen.note}
                                   </p>
                              </>
                         )}
                    </section>
               )}
               {receipt && (
                    <article aria-label={g.receipt}>
                         <header className="text-center">
                              <h1 className="text-base font-bold">{snapshot.organization.name}</h1>
                              <p>{snapshot.outlet.name}</p>
                              {snapshot.outlet.address && <p>{snapshot.outlet.address}</p>}
                              {snapshot.outlet.phone && (
                                   <p>{interpolate(r.phone, { phone: snapshot.outlet.phone })}</p>
                              )}
                              {snapshot.outlet.vatTin && (
                                   <p>{interpolate(r.vatTin, { tin: snapshot.outlet.vatTin })}</p>
                              )}
                              <p className="mt-1 font-semibold tracking-wide uppercase">
                                   {g.receipt}
                              </p>
                         </header>
                         <Rule />
                         <dl className="space-y-0.5">
                              <Row label={g.invoice} value={receipt.number} />
                              <Row
                                   label={g.date}
                                   value={`${formatDay(new Date(receipt.at).getTime(), locale)} · ${formatTime(clockAtRestaurant(new Date(receipt.at)).time, locale)}`}
                              />
                              <Row label={g.tableColumn} value={receipt.forWho} />
                              <Row label={r.cashier} value={receipt.by} />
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
                                                  <span className="block text-[11px]">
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
                         <ReceiptTotals receipt={receipt} />
                         <Rule />
                         <footer className="text-center">
                              <p className="text-[11px]">{m.offline.receiptNote}</p>
                              <p className="mt-1 font-semibold">{r.thanks}</p>
                              <p className="mt-1 text-[10px]">tok-scan</p>
                         </footer>
                    </article>
               )}
          </div>
     )
}

function ReceiptTotals({ receipt }: { receipt: ReceiptPrint }) {
     const { m } = useTranslations('billing')
     const g = m.guest
     const { totals, cash } = receipt
     return (
          <>
               <dl className="space-y-0.5">
                    <Row label={g.subtotal} value={money(totals.subtotal)} />
                    {totals.discount > 0 && (
                         <Row label={g.discount} value={`−${money(totals.discount)}`} />
                    )}
                    {totals.serviceCharge > 0 && (
                         <Row label={g.serviceCharge} value={money(totals.serviceCharge)} />
                    )}
                    {totals.vat > 0 && <Row label={g.vat} value={money(totals.vat)} />}
                    <Row
                         label={g.total}
                         value={money(totals.total)}
                         className="pt-1 text-sm font-bold"
                    />
                    {receipt.rate > 0 && (
                         <p className="tabular text-right text-[11px]">
                              {interpolate(g.riel, {
                                   amount: formatMoney(usdToKhr(totals.total, receipt.rate), 'KHR'),
                                   rate: receipt.rate.toLocaleString('en-US'),
                              })}
                         </p>
                    )}
               </dl>
               <Rule />
               <dl className="space-y-0.5">
                    <Row
                         label={`${g.paid} · ${m.methods.cash}`}
                         value={money(totals.total)}
                         className="font-semibold"
                    />
                    <Row label={g.received} value={cashPair(cash.received, cash.receivedKhr)} />
                    {(cash.change.usd > 0 || cash.change.khr > 0) && (
                         <Row label={g.change} value={cashPair(cash.change.usd, cash.change.khr)} />
                    )}
               </dl>
          </>
     )
}
