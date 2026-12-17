'use client'

import { Banknote, Plus } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import type { BillLine, BillTotals } from '../../logic/bill'
import type { OfflineOpenBill, OfflineTab, OfflineTable } from '../../logic/offline-sale'
import { chip, TILE } from '../../pos/components/tables-strip'

const usd = (v: number) => formatMoney(v, 'USD', { cents: true })

/** A table on the offline register: what is on it now, and its bill's total (null = free) */
export type OfflineTableEntry = {
     table: OfflineTable
     tab: OfflineTab | null
     online: OfflineOpenBill | null
     total: number | null
}

/**
 * Top of the offline register, like the POS's strip: New sale (no table), then every table — a
 * seated one with its bill's total (open before the internet went, or served offline), a free one
 * to start an order
 */
export function OfflineTableStrip({
     entries,
     current,
     onPick,
}: {
     entries: OfflineTableEntry[]
     current: number | 'new'
     onPick: (pick: number | 'new') => void
}) {
     const { m } = useTranslations('billing')
     return (
          <nav aria-label={m.offline.tables} className="mb-3 overflow-x-auto pb-1">
               <ul className="flex gap-2">
                    <li className="shrink-0">
                         <button
                              type="button"
                              aria-pressed={current === 'new'}
                              onClick={() => onPick('new')}
                              className={chip(current === 'new')}
                         >
                              <span className={cn(TILE, 'bg-brand-700 text-white')}>
                                   <Plus aria-hidden className="size-4" />
                              </span>
                              <span className="font-semibold text-ink">{m.pos.newSale}</span>
                         </button>
                    </li>
                    {entries.map(({ table, total }) => {
                         const on = current === table.id
                         return (
                              <li key={table.id} className="shrink-0">
                                   <button
                                        type="button"
                                        aria-pressed={on}
                                        onClick={() => onPick(table.id)}
                                        className={chip(on)}
                                   >
                                        <span
                                             className={cn(
                                                  TILE,
                                                  total === null
                                                       ? 'border border-dashed border-line text-ink-2'
                                                       : 'bg-ink text-paper',
                                             )}
                                        >
                                             {table.label}
                                        </span>
                                        <span className="leading-snug">
                                             <span className="block font-semibold text-ink">
                                                  {interpolate(m.desk.table, {
                                                       label: table.label,
                                                  })}
                                             </span>
                                             <span className="tabular block text-ink-2">
                                                  {total === null ? m.offline.free : usd(total)}
                                             </span>
                                        </span>
                                   </button>
                              </li>
                         )
                    })}
               </ul>
          </nav>
     )
}

/** The top of a table's ticket: whose it is, and what is on its bill already */
export function TableTicketTop({
     name,
     entry,
     lines,
}: {
     name: string
     entry: OfflineTableEntry
     lines: BillLine[]
}) {
     const { m } = useTranslations('billing')
     const copy = m.offline
     const hint = entry.tab ? copy.servedOffline : entry.online ? copy.openBefore : m.pos.freeHint
     return (
          <div className="space-y-3">
               <header className="flex items-center gap-3">
                    <span
                         className={cn(
                              TILE,
                              entry.total === null
                                   ? 'border border-dashed border-line text-ink-2'
                                   : 'bg-ink text-paper',
                         )}
                    >
                         {entry.table.label}
                    </span>
                    <div className="min-w-0">
                         <h2 className="font-bold text-ink">{name}</h2>
                         <p className="text-sm text-ink-2">{hint}</p>
                    </div>
               </header>
               {lines.length > 0 && (
                    <ul aria-label={copy.onBill} className="space-y-1.5 text-sm">
                         {lines.map((line, i) => (
                              <li key={i} className="flex gap-2">
                                   <span className="tabular w-7 shrink-0 font-semibold text-ink-2">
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
                                   <span className="tabular shrink-0 text-ink">
                                        {usd(line.amount)}
                                   </span>
                              </li>
                         ))}
                    </ul>
               )}
          </div>
     )
}

/** Nothing new on a table's ticket: its totals and Charge (nothing on it yet: a hint) */
export function TableTicketIdle({
     totals,
     onCharge,
}: {
     totals: BillTotals | null
     onCharge: () => void
}) {
     const { m } = useTranslations('billing')
     const g = m.guest
     if (!totals) return <p className="text-sm text-ink-2">{m.pos.freeHint}</p>
     const row = (label: string, value: string, strong = false) => (
          <div className={cn('flex justify-between gap-3', strong && 'text-base font-bold')}>
               <dt>{label}</dt>
               <dd className="tabular">{value}</dd>
          </div>
     )
     return (
          <div className="space-y-3">
               <dl className="space-y-1 text-sm text-ink">
                    {row(g.subtotal, usd(totals.subtotal))}
                    {totals.discount > 0 && row(g.discount, `−${usd(totals.discount)}`)}
                    {totals.serviceCharge > 0 && row(g.serviceCharge, usd(totals.serviceCharge))}
                    {totals.vat > 0 && row(g.vat, usd(totals.vat))}
                    {row(g.total, usd(totals.total), true)}
               </dl>
               <button
                    type="button"
                    onClick={onCharge}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-[0.9375rem] font-semibold text-white hover:bg-brand-800"
               >
                    <Banknote aria-hidden className="size-4" />
                    {interpolate(m.pos.charge, { amount: usd(totals.total) })}
               </button>
          </div>
     )
}
