import { BellRing, ChevronRight, Plus, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import type { BillingContent } from '@/i18n/en/billing'
import { formatMoney, formatTime, interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import type { DeskTable, FreeTable } from '../../desk/data'
import { posHref } from '../href'
import { visitName } from '../name'

type Kind = 'dining' | 'takeaway'
const kindOf = (t: DeskTable): Kind => (t.takeaway ? 'takeaway' : 'dining')
/** Needs the cashier: a table that asked for its bill, a takeaway not paid yet */
const waiting = (t: DeskTable) => (t.takeaway ? !t.prepaid : t.requested)
const usd = (v: number) => formatMoney(v, 'USD', { cents: true })

/**
 * Top of the POS register (guide p.14 "Active tables", decision #43): one short row (scrolls
 * sideways if it must, stays at the top) — New sale (no table), **Dining** (the tables with
 * guests) and **Takeaway** (sales with no table): each one chip with how many are open and how
 * many wait to pay, opening its list from the right; then the free tables (a walk-in sits down:
 * tap it, then the dishes).
 */
export function TablesStrip({
     tables,
     free,
     current,
     copy,
     desk,
     locale,
}: {
     tables: DeskTable[]
     free: FreeTable[]
     /** The chosen ticket: a visit, a free table, or the new sale */
     current: { visit: number } | { table: number } | 'new'
     copy: BillingContent['pos']
     desk: BillingContent['desk']
     locale: Locale
}) {
     const here = current === 'new' ? {} : current
     const onVisit = 'visit' in here ? here.visit : null
     const onTable = 'table' in here ? here.table : null
     const digits = (n: number) => localizeDigits(String(n), locale)

     const group = (kind: Kind) => {
          const list = tables.filter((t) => kindOf(t) === kind)
          if (!list.length) return null
          const toPay = list.filter(waiting).length
          // The visit on the ticket now, if it is one of these: the chip shows it
          const mine = list.find((t) => t.sessionId === onVisit)
          return (
               <li className="shrink-0">
                    <Link
                         href={posHref({ ...here, panel: kind })}
                         scroll={false}
                         aria-current={mine ? true : undefined}
                         className={chip(Boolean(mine))}
                    >
                         <span className={cn(TILE, 'relative bg-brand-700 text-white')}>
                              {kind === 'dining' ? (
                                   <UtensilsCrossed aria-hidden className="size-4" />
                              ) : (
                                   <ShoppingBag aria-hidden className="size-4" />
                              )}
                              {toPay > 0 && (
                                   <span
                                        aria-hidden
                                        className="tabular absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-saffron-500 px-1 text-[0.6875rem] font-bold text-ink ring-2 ring-white"
                                   >
                                        {digits(toPay)}
                                   </span>
                              )}
                         </span>
                         <span className="leading-snug">
                              <span className="block font-semibold text-ink">
                                   {kind === 'dining' ? desk.dining : copy.takeaway}
                              </span>
                              <span
                                   className={cn(
                                        'tabular block text-xs',
                                        !mine && toPay > 0 ? 'font-medium text-ink' : 'text-ink-2',
                                   )}
                              >
                                   {mine
                                        ? `${mine.takeaway ? `#${mine.short}` : mine.label} · ${usd(mine.total)}`
                                        : toPay > 0
                                          ? interpolate(copy.toPay, { count: digits(toPay) })
                                          : plural(locale, list.length, copy.open)}
                              </span>
                         </span>
                         <ChevronRight aria-hidden className="size-4 text-ink-3" />
                    </Link>
               </li>
          )
     }
     const groups = [group('dining'), group('takeaway')].filter(Boolean)

     return (
          <nav aria-label={copy.tables}>
               <ul className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:thin]">
                    <li className="shrink-0">
                         <Link
                              href={posHref()}
                              aria-current={current === 'new' || undefined}
                              className={chip(current === 'new')}
                         >
                              <span className={cn(TILE, 'bg-brand-700 text-white')}>
                                   <Plus aria-hidden className="size-4" />
                              </span>
                              <span className="font-semibold text-ink">{copy.newSale}</span>
                         </Link>
                    </li>
                    {groups}
                    {groups.length > 0 && free.length > 0 && (
                         <li aria-hidden className="mx-1 h-8 w-px shrink-0 bg-line" />
                    )}
                    {free.map((t) => (
                         <li key={t.tableId} className="shrink-0">
                              <Link
                                   href={posHref({ table: t.tableId })}
                                   aria-current={onTable === t.tableId || undefined}
                                   aria-label={`${interpolate(desk.table, { label: t.label })} · ${copy.free}`}
                                   className={cn(chip(onTable === t.tableId), 'border-dashed')}
                              >
                                   <span
                                        className={cn(
                                             TILE,
                                             'bg-paper text-ink-2 group-hover:text-ink',
                                        )}
                                   >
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

// One line per text: chips never wrap, the row scrolls instead
const TILE = 'flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold'
const ON = 'border-brand-700 bg-brand-50 ring-2 ring-brand-700/15'
const OFF = 'border-line bg-white hover:border-brand-700/40 hover:bg-paper'
const chip = (on: boolean) =>
     cn(
          'group flex h-14 items-center gap-3 rounded-2xl border pr-4 pl-2 text-sm whitespace-nowrap transition-colors',
          on ? ON : OFF,
     )

/**
 * The Dining / Takeaway panel (`panel=dining|takeaway`): those open visits, the ones waiting to
 * pay first (bill requested / not paid yet), then by when they started. Tap one: its ticket.
 */
export function VisitList({
     kind,
     tables,
     current,
     locale,
     copy,
     desk,
}: {
     kind: Kind
     tables: DeskTable[]
     /** The visit on the ticket now */
     current: number | null
     locale: Locale
     copy: BillingContent['pos']
     desk: BillingContent['desk']
}) {
     const list = tables
          .filter((t) => kindOf(t) === kind)
          .sort((a, b) => Number(waiting(b)) - Number(waiting(a)))
     if (!list.length) {
          return <p className="text-sm text-ink-2">{plural(locale, 0, copy.open)}</p>
     }
     return (
          <ul className="space-y-2">
               {list.map((t) => {
                    const on = t.sessionId === current
                    const wait = waiting(t)
                    // Dining: "Bill requested" / "Dining" · takeaway: "To pay" / "Paid · in the kitchen"
                    const tag: ReactNode = t.takeaway ? (
                         t.prepaid ? (
                              copy.prepaid
                         ) : (
                              copy.unpaid
                         )
                    ) : t.requested ? (
                         <>
                              <BellRing aria-hidden className="size-3" />
                              {desk.requested}
                         </>
                    ) : (
                         desk.dining
                    )
                    return (
                         <li key={t.sessionId}>
                              <Link
                                   href={posHref({ visit: t.sessionId })}
                                   scroll={false}
                                   aria-current={on || undefined}
                                   className={cn(
                                        'flex items-center gap-3 rounded-2xl border p-3 transition-colors',
                                        on ? ON : OFF,
                                   )}
                              >
                                   <span
                                        className={cn(
                                             TILE,
                                             !t.takeaway && t.requested
                                                  ? 'bg-saffron-500 text-ink'
                                                  : 'bg-brand-700 text-white',
                                        )}
                                   >
                                        {t.takeaway ? (
                                             <ShoppingBag aria-hidden className="size-4" />
                                        ) : (
                                             t.label
                                        )}
                                   </span>
                                   <span className="min-w-0 flex-1 leading-snug">
                                        <span className="block truncate font-semibold text-ink">
                                             {visitName(t, { pos: copy, desk })}
                                        </span>
                                        <span className="tabular block text-xs text-ink-2">
                                             {interpolate(copy.since, {
                                                  time: formatTime(
                                                       clockAtRestaurant(new Date(t.startedAt))
                                                            .time,
                                                       locale,
                                                  ),
                                             })}
                                        </span>
                                   </span>
                                   <span className="shrink-0 text-right leading-snug">
                                        <span className="tabular block font-semibold text-ink">
                                             {usd(t.total)}
                                        </span>
                                        <span
                                             className={cn(
                                                  'mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                                                  wait
                                                       ? 'bg-saffron-100 text-ink'
                                                       : t.prepaid
                                                         ? 'bg-success/10 text-brand-700'
                                                         : 'bg-paper text-ink-2',
                                             )}
                                        >
                                             {tag}
                                        </span>
                                   </span>
                              </Link>
                         </li>
                    )
               })}
          </ul>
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
