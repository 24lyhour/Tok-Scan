import Link from 'next/link'

import type { ReportsContent } from '@/i18n/messages'
import { ALL_DAY, type Shift, timeOf } from '@/modules/tenancy/rules'
import { Select } from '@/shared/components/form'
import {
     TableToolButton,
     TokScanList,
     TokScanTable,
     type TableColumn,
} from '@/shared/components/tok-scan-table'
import { StatusPill, type StatusTone } from '@/shared/components/ui/status-pill'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, formatTime, interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'

import { shiftLabel, shiftToken, type SheetTexts } from '../../logic/export-sheets'
import type { SummaryOrder } from '../../logic/sales-summary'
import { summaryQuery, type SummaryFilters } from '../../logic/summary-filters'
import {
     filterTransactions,
     NOBODY,
     TRANSACTION_TABS,
     TRANSACTIONS_PAGE_SIZE,
     TRANSACTIONS_PAGE_SIZES,
     transactionsHref,
     type TransactionsQuery,
} from '../../logic/transactions'

const TONE: Partial<Record<SummaryOrder['status'], StatusTone>> = {
     served: 'success',
     completed: 'success',
     cancelled: 'error',
}
const money = (amount: number) => formatMoney(amount, 'USD', { cents: true })

/**
 * Sales summary → Transactions: every order of the chosen business days, with status tabs,
 * search (order, table, staff), shift and staff filters, and the totals of what the filter shows.
 * Server-rendered; the filters live in the address next to the report's own (from, to, scope).
 */
export function Transactions({
     orders,
     filters,
     query,
     texts,
     stampOf,
     multiBranch,
     shiftsByBranch,
     m,
     locale,
}: {
     orders: readonly SummaryOrder[]
     filters: SummaryFilters
     query: TransactionsQuery
     texts: SheetTexts
     /** When it was placed: "2026-12-02 00:50" (a night order can be after midnight) */
     stampOf: (ms: number) => string
     multiBranch: boolean
     /** Each branch's shifts — their hours are shown in the shift filter */
     shiftsByBranch: readonly (readonly Shift[])[]
     m: ReportsContent['sales']
     locale: Locale
}) {
     const copy = m.transactions
     const c = m.columns
     const n = (value: number) => localizeDigits(value, locale)
     const result = filterTransactions(orders, query)
     const { totals } = result
     // The report's own filters, kept by every transactions link and form
     const keep = Object.fromEntries(new URLSearchParams(summaryQuery(filters)))
     const href = (change: Partial<TransactionsQuery>) =>
          transactionsHref(APP_ROUTES.reportsTransactions, keep, query, change)
     const filtered = Boolean(
          query.q ||
          query.shift ||
          query.fromTime ||
          query.toTime ||
          query.staff ||
          query.tab !== 'all',
     )
     // "Morning · 6:00 AM–2:00 PM" — the hours only when every branch works that shift the same
     const hoursOf = (token: string) => {
          const spans = new Set(
               shiftsByBranch.flatMap((shifts) =>
                    shifts
                         .filter((sh) => sh.key !== ALL_DAY.key && shiftToken(sh) === token)
                         .map((sh) => `${timeOf(sh.starts)}|${timeOf(sh.starts + sh.minutes)}`),
               ),
          )
          if (spans.size !== 1) return ''
          const [from = '', to = ''] = [...spans][0]!.split('|')
          return ` · ${formatTime(from, locale)}–${formatTime(to, locale)}`
     }
     // The rows per page ride along with the search form (the default is left out)
     const size = query.size === TRANSACTIONS_PAGE_SIZE ? undefined : String(query.size)

     const columns: TableColumn<SummaryOrder>[] = [
          {
               id: 'order',
               header: c.order,
               cell: (o) => <span className="font-semibold text-ink">{o.number}</span>,
               className: 'whitespace-nowrap',
          },
          {
               id: 'time',
               header: c.time,
               cell: (o) => (
                    <span className="tabular whitespace-nowrap">{stampOf(o.placedAt)}</span>
               ),
          },
          ...(multiBranch
               ? [{ id: 'branch', header: c.branch, cell: (o: SummaryOrder) => o.outlet.name }]
               : []),
          { id: 'shift', header: c.shift, cell: (o) => shiftLabel(o.shift, texts) },
          { id: 'table', header: c.table, cell: (o) => o.table },
          {
               id: 'status',
               header: c.status,
               cell: (o) => (
                    <StatusPill tone={TONE[o.status] ?? 'neutral'}>
                         {texts.status[o.status]}
                    </StatusPill>
               ),
          },
          {
               id: 'staff',
               header: c.staff,
               // A cancelled order was never served
               cell: (o) => (o.status === 'cancelled' ? '—' : (o.servedBy ?? m.nobody)),
          },
          {
               id: 'payment',
               header: c.payment,
               // Cash / KHQR / card arrive with Billing & Payments (Modules 3–4)
               cell: () => (
                    <span className="text-ink-3" title={copy.paymentSoon}>
                         —
                    </span>
               ),
          },
          {
               id: 'total',
               header: c.total,
               align: 'right',
               cell: (o) => (
                    <span
                         className={
                              o.status === 'cancelled'
                                   ? 'tabular text-ink-3 line-through'
                                   : 'tabular font-semibold text-ink'
                         }
                    >
                         {money(o.total)}
                    </span>
               ),
          },
     ]

     return (
          <section aria-labelledby="transactions-title" className="space-y-3">
               <div className="flex flex-wrap items-baseline justify-end gap-2">
                    {/* The tab already says it: a heading for screen readers only */}
                    <h2 id="transactions-title" className="sr-only">
                         {copy.title}
                    </h2>
                    {filtered && (
                         <Link
                              href={transactionsHref(APP_ROUTES.reportsTransactions, keep, {
                                   tab: 'all',
                                   q: '',
                                   page: 1,
                                   shift: '',
                                   fromTime: '',
                                   toTime: '',
                                   staff: '',
                                   size: query.size,
                              })}
                              className="text-xs font-semibold text-brand-700 hover:underline"
                         >
                              {copy.clear}
                         </Link>
                    )}
               </div>
               <TokScanList
                    tabs={{
                         label: copy.status,
                         active: query.tab,
                         items: TRANSACTION_TABS.map((id) => ({
                              id,
                              label: copy.tabs[id],
                              count: n(result.counts[id]),
                              href: href({ tab: id }),
                         })),
                    }}
                    search={{
                         action: APP_ROUTES.reportsTransactions,
                         placeholder: copy.search,
                         defaultValue: query.q,
                         keep: {
                              ...keep,
                              tab: query.tab === 'all' ? undefined : query.tab,
                              size,
                         },
                    }}
                    filters={
                         <>
                              <Select
                                   compact
                                   name="txShift"
                                   aria-label={c.shift}
                                   defaultValue={query.shift}
                              >
                                   <option value="">{copy.allShifts}</option>
                                   {result.shifts.map(({ token, shift }) => (
                                        <option key={token} value={token}>
                                             {shiftLabel(shift, texts)}
                                             {hoursOf(token)}
                                        </option>
                                   ))}
                              </Select>
                              <span className="inline-flex items-center gap-1.5 text-sm text-ink-2">
                                   <input
                                        type="time"
                                        name="txFrom"
                                        aria-label={copy.fromTime}
                                        title={copy.fromTime}
                                        defaultValue={query.fromTime}
                                        className="h-10 rounded-xl border border-line bg-white px-2.5 text-sm text-ink outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
                                   />
                                   <span aria-hidden>–</span>
                                   <input
                                        type="time"
                                        name="txTo"
                                        aria-label={copy.toTime}
                                        title={copy.toTime}
                                        defaultValue={query.toTime}
                                        className="h-10 rounded-xl border border-line bg-white px-2.5 text-sm text-ink outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
                                   />
                              </span>
                              <Select
                                   compact
                                   name="staff"
                                   aria-label={c.staff}
                                   defaultValue={query.staff}
                              >
                                   <option value="">{copy.allStaff}</option>
                                   {result.staff.map((name) => (
                                        <option key={name} value={name}>
                                             {name === NOBODY ? m.nobody : name}
                                        </option>
                                   ))}
                              </Select>
                              <TableToolButton disabled title={copy.paymentSoon}>
                                   {copy.paymentMethod}
                                   <span className="rounded-full bg-paper px-1.5 text-[0.625rem] font-semibold">
                                        {copy.soon}
                                   </span>
                              </TableToolButton>
                              <button
                                   type="submit"
                                   className="h-10 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper"
                              >
                                   {copy.apply}
                              </button>
                         </>
                    }
                    pagination={{
                         page: result.page,
                         totalPages: result.totalPages,
                         total: result.total,
                         pageSize: query.size,
                         hrefFor: (page) => href({ page }),
                         labels: copy.pages,
                         locale,
                         sizes: {
                              options: TRANSACTIONS_PAGE_SIZES,
                              label: copy.perPage,
                              hrefFor: (size) => href({ size }),
                         },
                    }}
               >
                    <TokScanTable
                         caption={copy.title}
                         rows={result.rows}
                         rowKey={(o) => o.id}
                         columns={columns}
                         empty={copy.empty}
                    />
                    {/* What everything the filter shows adds up to (all pages) */}
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line bg-paper/60 px-4 py-3 text-sm">
                         <p className="font-semibold text-ink">{copy.totals}</p>
                         <dl aria-label={copy.totals} className="contents">
                              {[
                                   { label: copy.sales, value: n(totals.sales) },
                                   { label: c.gross, value: money(totals.gross) },
                                   { label: c.serviceCharge, value: money(totals.serviceCharge) },
                                   { label: c.vat, value: money(totals.vat) },
                                   { label: c.total, value: money(totals.total), strong: true },
                                   ...(totals.cancelled
                                        ? [
                                               {
                                                    label: c.cancelled,
                                                    value: interpolate(copy.cancelledValue, {
                                                         count: n(totals.cancelled),
                                                         amount: money(totals.cancelledValue),
                                                    }),
                                               },
                                          ]
                                        : []),
                              ].map(({ label, value, strong }) => (
                                   <div key={label} className="flex items-baseline gap-1.5">
                                        <dt className="text-xs text-ink-3">{label}</dt>
                                        <dd
                                             className={
                                                  strong
                                                       ? 'tabular font-bold text-ink'
                                                       : 'tabular text-ink-2'
                                             }
                                        >
                                             {value}
                                        </dd>
                                   </div>
                              ))}
                         </dl>
                    </div>
               </TokScanList>
          </section>
     )
}
