'use client'

import { useEffect, useRef } from 'react'

import { useTranslations } from '@/i18n/client'
import { formatMoney, plural } from '@/shared/i18n/format'
import type { FeedLine, FeedTotals } from '@/shared/lib/customer-feed'

const money = (n: number) => formatMoney(n, 'USD', { cents: true })

/**
 * The customer's copy of the cashier's ticket (decided 2026-12-08, like any POS customer display):
 * each dish as it is rung up — quantity, name, its options and note, amount — the one just added or
 * changed glows; the newest scrolled into view. The subtotal, discount, service charge and VAT
 * under it (the total is shown big beside it).
 */
export function DisplayTicket({
     title,
     lines,
     totals,
}: {
     title: string
     lines: FeedLine[]
     totals: FeedTotals | null
}) {
     const { m, locale } = useTranslations('billing')
     const labels = m.guest
     const count = lines.reduce((sum, l) => sum + l.quantity, 0)
     const end = useRef<HTMLLIElement>(null)
     useEffect(() => {
          end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
     }, [lines.length, count])

     return (
          <section
               aria-labelledby="display-ticket"
               className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl bg-white shadow-card"
          >
               <header className="flex items-baseline justify-between gap-4 border-b border-line px-8 py-5">
                    <h1 id="display-ticket" className="text-3xl font-bold text-ink">
                         {m.display.yourOrder}
                    </h1>
                    <p className="truncate text-lg text-ink-2">
                         {[title, plural(locale, count, m.display.items)]
                              .filter(Boolean)
                              .join(' · ')}
                    </p>
               </header>
               <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto px-4">
                    {lines.map((line, i) => {
                         const details = [...line.options, line.note].filter(Boolean)
                         return (
                              <li
                                   // A changed line mounts again: it glows
                                   key={`${i}|${line.name}|${line.quantity}|${line.amount}`}
                                   ref={i === lines.length - 1 ? end : undefined}
                                   className="flex animate-flash items-start gap-4 rounded-2xl px-4 py-4"
                              >
                                   <span className="tabular flex h-10 min-w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 px-2 text-xl font-bold text-brand-700">
                                        {line.quantity}
                                   </span>
                                   <span className="min-w-0 flex-1 pt-1">
                                        <span className="block text-2xl font-semibold text-ink">
                                             {line.name}
                                        </span>
                                        {details.length > 0 && (
                                             <span className="mt-0.5 block text-lg text-ink-2">
                                                  {details.join(' · ')}
                                             </span>
                                        )}
                                   </span>
                                   <span className="tabular pt-1 text-2xl font-semibold text-ink">
                                        {money(line.amount)}
                                   </span>
                              </li>
                         )
                    })}
               </ul>
               {totals && (
                    <dl className="space-y-1.5 border-t border-line bg-paper/60 px-8 py-5 text-xl">
                         <Row label={labels.subtotal} value={money(totals.subtotal)} />
                         {totals.discount > 0 && (
                              <Row label={labels.discount} value={`−${money(totals.discount)}`} />
                         )}
                         {totals.serviceCharge > 0 && (
                              <Row
                                   label={labels.serviceCharge}
                                   value={money(totals.serviceCharge)}
                              />
                         )}
                         {totals.vat > 0 && <Row label={labels.vat} value={money(totals.vat)} />}
                    </dl>
               )}
          </section>
     )
}

function Row({ label, value }: { label: string; value: string }) {
     return (
          <div className="flex justify-between text-ink-2">
               <dt>{label}</dt>
               <dd className="tabular">{value}</dd>
          </div>
     )
}
