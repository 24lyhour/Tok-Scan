import { BellRing, Plus } from 'lucide-react'
import Link from 'next/link'

import type { BillingContent } from '@/i18n/en/billing'
import { formatMoney, interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import type { DeskTable, FreeTable } from '../../desk/data'
import { posHref } from '../href'
import { visitName } from '../name'

/**
 * Top of the POS register (guide p.14 "Active tables", decision #43): one row (scrolls sideways,
 * stays at the top) to switch tickets —
 * New sale (no table), then every open visit (bill requested first, saffron), then the free
 * tables (a walk-in sits down: tap it, then the dishes).
 */
export function TablesStrip({
     tables,
     free,
     current,
     copy,
     desk,
}: {
     tables: DeskTable[]
     free: FreeTable[]
     /** The chosen ticket: a visit, a free table, or the new sale */
     current: { visit: number } | { table: number } | 'new'
     copy: BillingContent['pos']
     desk: BillingContent['desk']
}) {
     const isCurrent = (at: { visit: number } | { table: number }) =>
          current !== 'new' &&
          ('visit' in at
               ? 'visit' in current && current.visit === at.visit
               : 'table' in current && current.table === at.table)
     const tile = 'flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold'
     const chip = (on: boolean) =>
          cn(
               'flex h-12 shrink-0 items-center gap-2 rounded-xl border pr-3 pl-1.5 text-sm hover:bg-paper',
               on
                    ? 'border-brand-700 bg-brand-50 ring-2 ring-brand-700/20'
                    : 'border-line bg-white',
          )
     return (
          <nav aria-label={copy.tables}>
               <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                    <li>
                         <Link
                              href={posHref()}
                              aria-current={current === 'new' || undefined}
                              className={chip(current === 'new')}
                         >
                              <span className={cn(tile, 'bg-brand-700 text-white')}>
                                   <Plus aria-hidden className="size-4" />
                              </span>
                              <span className="font-semibold text-ink">{copy.newSale}</span>
                         </Link>
                    </li>
                    {tables.map((t) => (
                         <li key={t.sessionId}>
                              <Link
                                   href={posHref({ visit: t.sessionId })}
                                   aria-current={isCurrent({ visit: t.sessionId }) || undefined}
                                   aria-label={visitName(t, { pos: copy, desk })}
                                   className={chip(isCurrent({ visit: t.sessionId }))}
                              >
                                   <span
                                        className={cn(
                                             tile,
                                             t.requested
                                                  ? 'bg-saffron-500 text-ink'
                                                  : 'bg-brand-700 text-white',
                                        )}
                                   >
                                        {t.takeaway ? copy.takeawayTag : t.label}
                                   </span>
                                   <span className="leading-tight">
                                        <span className="tabular block font-semibold text-ink">
                                             {formatMoney(t.total, 'USD', { cents: true })}
                                        </span>
                                        <span className="flex items-center gap-1 text-xs text-ink-2">
                                             {t.requested && (
                                                  <BellRing aria-hidden className="size-3" />
                                             )}
                                             {t.requested
                                                  ? desk.requested
                                                  : t.prepaid
                                                    ? copy.prepaid
                                                    : t.takeaway
                                                      ? `#${t.short} · ${copy.unpaid}`
                                                      : desk.dining}
                                        </span>
                                   </span>
                              </Link>
                         </li>
                    ))}
                    {free.map((t) => (
                         <li key={t.tableId}>
                              <Link
                                   href={posHref({ table: t.tableId })}
                                   aria-current={isCurrent({ table: t.tableId }) || undefined}
                                   aria-label={`${interpolate(desk.table, { label: t.label })} · ${copy.free}`}
                                   className={cn(
                                        chip(isCurrent({ table: t.tableId })),
                                        'border-dashed',
                                   )}
                              >
                                   <span className={cn(tile, 'bg-paper text-ink-2')}>
                                        {t.label}
                                   </span>
                                   <span className="text-xs text-ink-2">{copy.free}</span>
                              </Link>
                         </li>
                    ))}
               </ul>
          </nav>
     )
}

/** Above the strip (and all that's left of it when folded away): "Tables · 10 open · 1 to pay" */
export function TablesSummary({
     tables,
     locale,
     copy,
}: {
     tables: DeskTable[]
     locale: Locale
     copy: BillingContent['pos']
}) {
     const toPay = tables.filter((t) => t.requested).length
     return (
          <p className="tabular text-xs text-ink-2">
               <span className="font-semibold text-ink">{copy.tables}</span> ·{' '}
               {plural(locale, tables.length, copy.open)}
               {toPay > 0 && (
                    <>
                         {' '}
                         ·{' '}
                         {interpolate(copy.toPay, {
                              count: localizeDigits(String(toPay), locale),
                         })}
                    </>
               )}
          </p>
     )
}
