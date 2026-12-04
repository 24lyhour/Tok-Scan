'use client'

import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { Select } from '@/shared/components/form'
import { TableCard, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { StatusPill, type StatusTone } from '@/shared/components/ui/status-pill'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, formatTime, interpolate, localizeDigits } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'
import { clockAtRestaurant } from '@/shared/lib/time'

import { PAYMENT_METHODS, type PaymentMethod } from '../../collections/payments/constants'
import type { LedgerRow } from '../data'

const TABS = ['all', 'payments', 'refunds'] as const
type Tab = (typeof TABS)[number]

const TONE: Record<LedgerRow['status'], StatusTone> = {
     paid: 'success',
     partlyRefunded: 'warning',
     refunded: 'error',
     refund: 'error',
}

const money = (v: number) => formatMoney(v, 'USD', { cents: true })
const cents = (v: number) => Math.round(v * 100) / 100

const inTab = (row: LedgerRow, tab: Tab) =>
     tab === 'all' || (tab === 'payments' ? row.kind === 'payment' : row.kind === 'refund')

/**
 * The counter's Transactions tab (decided 2026-12-04, guide p.12 "Payment transactions"): today's
 * payments and refunds at this branch — transaction, invoice (→ its receipt), table, method,
 * amount, status, who, time. Tabs All / Payments / Refunds, a method filter and a search work in
 * the browser; the totals (collected, refunded, net, by method) follow what is shown.
 */
export function PaymentsLedger({ rows }: { rows: LedgerRow[] }) {
     const { m, locale } = useTranslations('billing')
     const copy = m.ledger
     const c = copy.columns
     const [tab, setTab] = useState<Tab>('all')
     const [method, setMethod] = useState<PaymentMethod | ''>('')
     const [q, setQ] = useState('')

     const shown = useMemo(() => {
          const needle = q.trim().toLowerCase()
          return rows.filter(
               (r) =>
                    inTab(r, tab) &&
                    (!method || r.method === method) &&
                    (!needle ||
                         [r.number, r.invoice, r.label, r.by, r.reference].some((v) =>
                              v.toLowerCase().includes(needle),
                         )),
          )
     }, [rows, tab, method, q])

     const collected = cents(
          shown.filter((r) => r.kind === 'payment').reduce((s, r) => s + r.amount, 0),
     )
     const refunded = cents(
          shown.filter((r) => r.kind === 'refund').reduce((s, r) => s - r.amount, 0),
     )
     const byMethod = PAYMENT_METHODS.flatMap((pm) => {
          const sum = cents(shown.filter((r) => r.method === pm).reduce((s, r) => s + r.amount, 0))
          return shown.some((r) => r.method === pm) ? [{ method: pm, sum }] : []
     })
     const counts: Record<Tab, number> = {
          all: rows.length,
          payments: rows.filter((r) => r.kind === 'payment').length,
          refunds: rows.filter((r) => r.kind === 'refund').length,
     }

     const columns: TableColumn<LedgerRow>[] = [
          {
               id: 'transaction',
               header: c.transaction,
               className: 'whitespace-nowrap',
               cell: (r) => <span className="tabular font-semibold text-ink">{r.number}</span>,
          },
          {
               id: 'invoice',
               header: c.invoice,
               className: 'whitespace-nowrap',
               cell: (r) =>
                    r.invoice ? (
                         <a
                              href={APP_ROUTES.receipt(r.invoice)}
                              target="_blank"
                              rel="noopener"
                              className="tabular font-medium text-brand-700 hover:underline"
                         >
                              {r.invoice}
                         </a>
                    ) : (
                         '–'
                    ),
          },
          {
               id: 'table',
               header: c.table,
               cell: (r) => r.label || (r.eatIn ? m.pos.saleType.dining : m.pos.takeaway),
          },
          {
               id: 'method',
               header: c.method,
               cell: (r) => (
                    <span>
                         {m.methods[r.method]}
                         {r.reference && (
                              <span className="block max-w-40 truncate text-xs text-ink-3">
                                   {r.reference}
                              </span>
                         )}
                    </span>
               ),
          },
          {
               id: 'amount',
               header: c.amount,
               align: 'right',
               cell: (r) => (
                    <span
                         className={cn(
                              'tabular font-semibold whitespace-nowrap',
                              r.amount < 0 ? 'text-error' : 'text-ink',
                         )}
                    >
                         {r.amount < 0 ? `−${money(-r.amount)}` : money(r.amount)}
                    </span>
               ),
          },
          {
               id: 'status',
               header: c.status,
               cell: (r) => <StatusPill tone={TONE[r.status]}>{copy.status[r.status]}</StatusPill>,
          },
          {
               id: 'by',
               header: c.by,
               cell: (r) => (
                    <span>
                         {r.by}
                         {r.approvedBy && (
                              <span className="block text-xs text-ink-3">
                                   {interpolate(copy.approved, { name: r.approvedBy })}
                              </span>
                         )}
                    </span>
               ),
          },
          {
               id: 'time',
               header: c.time,
               cell: (r) => (
                    <span className="tabular whitespace-nowrap">
                         {formatTime(clockAtRestaurant(new Date(r.at)).time, locale)}
                    </span>
               ),
          },
     ]

     return (
          <TableCard>
               <div
                    role="tablist"
                    aria-label={m.tabs.transactions}
                    className="flex gap-1 overflow-x-auto border-b border-line px-3"
               >
                    {TABS.map((t) => (
                         <button
                              key={t}
                              type="button"
                              role="tab"
                              aria-selected={t === tab}
                              onClick={() => setTab(t)}
                              className={cn(
                                   '-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-3 text-sm whitespace-nowrap',
                                   t === tab
                                        ? 'border-brand-700 font-semibold text-ink'
                                        : 'border-transparent text-ink-2 hover:text-ink',
                              )}
                         >
                              {copy.tabs[t]}
                              <span className="rounded-full bg-paper px-1.5 text-xs font-semibold text-ink-2">
                                   {localizeDigits(counts[t], locale)}
                              </span>
                         </button>
                    ))}
               </div>
               <div className="flex flex-wrap items-center gap-2 p-3">
                    <label className="relative min-w-48 flex-1">
                         <span className="sr-only">{copy.search}</span>
                         <Search
                              aria-hidden
                              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                         />
                         <input
                              type="search"
                              value={q}
                              onChange={(e) => setQ(e.target.value)}
                              placeholder={copy.search}
                              className="h-10 w-full rounded-xl border border-line bg-white pr-3 pl-9 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
                         />
                    </label>
                    <Select
                         compact
                         aria-label={c.method}
                         value={method}
                         onChange={(e) => setMethod(e.target.value as PaymentMethod | '')}
                    >
                         <option value="">{copy.allMethods}</option>
                         {PAYMENT_METHODS.map((pm) => (
                              <option key={pm} value={pm}>
                                   {m.methods[pm]}
                              </option>
                         ))}
                    </Select>
               </div>
               <TokScanTable
                    rows={shown}
                    rowKey={(r) => r.key}
                    columns={columns}
                    caption={m.tabs.transactions}
                    minWidth="56rem"
                    empty={rows.length === 0 ? copy.empty : copy.noMatch}
               />
               {/* What the rows shown add up to */}
               <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line bg-paper/60 px-4 py-3 text-sm">
                    <dl className="contents">
                         {[
                              { label: copy.collected, value: money(collected) },
                              ...(refunded > 0
                                   ? [{ label: copy.refunded, value: `−${money(refunded)}` }]
                                   : []),
                              {
                                   label: copy.net,
                                   value: money(cents(collected - refunded)),
                                   strong: true,
                              },
                              ...byMethod.map((x) => ({
                                   label: m.methods[x.method],
                                   value: money(x.sum),
                              })),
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
          </TableCard>
     )
}
