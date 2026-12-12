import type { ReactNode } from 'react'

import type { ReportsContent } from '@/i18n/messages'
import { formatMoney, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import { ReportCard } from '@/shared/components/ui/report-card'
import type { CategoryRow, ProductRow, SalesSummary } from '../../logic/sales-report'

/**
 * The sales summary, read top to bottom like a receipt: gross − discounts − refunds = net,
 * + service charge + VAT = total collected.
 */
export function SummaryCard({
     summary,
     m,
}: {
     summary: SalesSummary
     m: ReportsContent['summary']
}) {
     const row = (label: ReactNode, amount: string, strong = false, hint?: string) => (
          <div
               className={cn(
                    'flex items-baseline justify-between gap-3 py-2',
                    strong && 'font-semibold text-ink',
               )}
          >
               <dt className={cn(!strong && 'text-ink-2')}>
                    {label}
                    {hint && <span className="block text-xs font-normal text-ink-3">{hint}</span>}
               </dt>
               <dd className="tabular shrink-0">{amount}</dd>
          </div>
     )
     const later = (label: string) => (
          <>
               {label} <span className="text-xs text-ink-3">· {m.withBilling}</span>
          </>
     )
     return (
          <ReportCard title={m.title}>
               <dl aria-label={m.title} className="divide-y divide-line text-sm">
                    {row(m.gross, formatMoney(summary.gross), false, m.grossHint)}
                    {row(later(m.discounts), `− ${formatMoney(summary.discounts)}`)}
                    {row(later(m.refunds), `− ${formatMoney(summary.refunds)}`)}
                    {row(m.net, formatMoney(summary.net), true)}
                    {row(m.serviceCharge, `+ ${formatMoney(summary.serviceCharge)}`)}
                    {row(m.vat, `+ ${formatMoney(summary.vat)}`)}
                    {row(m.total, formatMoney(summary.total), true)}
               </dl>
               <p className="mt-3 text-xs text-ink-3">{m.basis}</p>
          </ReportCard>
     )
}

/** Units sold per dish, with what each brought in (guide p.16: #, PRODUCT, QTY, REVENUE) */
export function TopProducts({
     rows,
     m,
     locale,
}: {
     rows: ProductRow[]
     m: ReportsContent['products']
     locale: Locale
}) {
     const n = (value: number) => localizeDigits(value, locale)
     return (
          <ReportCard title={m.title}>
               {rows.length === 0 ? (
                    <p className="text-sm text-ink-3">{m.empty}</p>
               ) : (
                    <table aria-label={m.title} className="w-full text-sm">
                         <thead>
                              <tr className="text-left text-xs text-ink-3">
                                   <th scope="col" className="w-8 pb-2 font-medium">
                                        {m.rank}
                                   </th>
                                   <th scope="col" className="pb-2 font-medium">
                                        {m.product}
                                   </th>
                                   <th scope="col" className="pb-2 text-right font-medium">
                                        {m.qty}
                                   </th>
                                   <th scope="col" className="pb-2 text-right font-medium">
                                        {m.revenue}
                                   </th>
                              </tr>
                         </thead>
                         <tbody className="divide-y divide-line">
                              {rows.map((row, i) => (
                                   <tr key={row.key}>
                                        <td className="tabular py-2 text-ink-3">{n(i + 1)}</td>
                                        <td className="max-w-0 truncate py-2 font-medium text-ink">
                                             {row.name}
                                        </td>
                                        <td className="tabular py-2 text-right">
                                             {n(row.quantity)}
                                        </td>
                                        <td className="tabular py-2 text-right">
                                             {formatMoney(row.revenue)}
                                        </td>
                                   </tr>
                              ))}
                         </tbody>
                    </table>
               )}
          </ReportCard>
     )
}

/** Each category's sales and share; the biggest one in saffron (the single most important value) */
export function Categories({
     rows,
     m,
     locale,
}: {
     rows: CategoryRow[]
     m: ReportsContent['categories']
     locale: Locale
}) {
     return (
          <ReportCard title={m.title}>
               {rows.length === 0 ? (
                    <p className="text-sm text-ink-3">{m.empty}</p>
               ) : (
                    <ol aria-label={m.title} className="space-y-3">
                         {rows.map((row, i) => (
                              <li key={row.key}>
                                   <div className="flex items-baseline justify-between gap-3 text-sm">
                                        <span className="truncate font-medium text-ink">
                                             {row.key === 'other' ? m.other : row.name}
                                        </span>
                                        <span className="tabular shrink-0 text-xs text-ink-3">
                                             {formatMoney(row.revenue)} ·{' '}
                                             {localizeDigits(row.share, locale)}%
                                        </span>
                                   </div>
                                   <div aria-hidden className="mt-1.5 h-1.5 rounded-full bg-paper">
                                        <div
                                             className={cn(
                                                  'h-full origin-left animate-grow-right rounded-full motion-reduce:animate-none',
                                                  i === 0 ? 'bg-saffron-500' : 'bg-brand-600',
                                             )}
                                             style={{ width: `${Math.max(2, row.share)}%` }}
                                        />
                                   </div>
                              </li>
                         ))}
                    </ol>
               )}
          </ReportCard>
     )
}
