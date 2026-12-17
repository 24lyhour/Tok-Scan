import { BellRing, ChevronRight, History, Plus, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import type { BillingContent } from '@/i18n/en/billing'
import {
     formatDay,
     formatMoney,
     formatTime,
     interpolate,
     localizeDigits,
     plural,
} from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import type { DeskTable, FreeTable, HeldTable } from '../../desk/data'
import { posHref } from '../href'
import { visitName } from '../name'

/**
 * The strip's groups, as the New sale tabs say it: Dining (eats here: at a table, or with no table
 * chosen), Takeaway, and what was left from earlier days
 */
type Kind = 'dining' | 'takeaway' | 'earlier'
const kindOf = (t: DeskTable): Kind =>
     t.earlier ? 'earlier' : t.takeaway && !t.eatIn ? 'takeaway' : 'dining'
/** Needs the cashier: a table that asked for its bill, a takeaway not paid yet */
const waiting = (t: DeskTable) => (t.takeaway ? !t.prepaid : t.requested)
const usd = (v: number) => formatMoney(v, 'USD', { cents: true })

/**
 * The days the earlier visits are from, oldest to newest: "2 Dec – 3 Dec", or "2 Dec" when all are
 * from one day; null when there are none. Next to the "Earlier days" title (chip and panel).
 */
export function earlierDays(tables: readonly DeskTable[], locale: Locale): string | null {
     const times = tables.filter((t) => t.earlier).map((t) => new Date(t.startedAt).getTime())
     if (!times.length) return null
     const first = formatDay(Math.min(...times), locale)
     const last = formatDay(Math.max(...times), locale)
     return first === last ? first : `${first} – ${last}`
}

/**
 * Top of the POS register (guide p.14 "Active tables", decision #43): one short row (scrolls
 * sideways if it must, stays at the top) — New sale (no table), **Dining** (the tables with
 * guests, and "Dining #0007" sales with no table) and **Takeaway**: each one chip with how many are open and how
 * many wait to pay, opening its list from the right; **Earlier days** (red) only when visits were
 * left open from a previous business day — to charge them or cancel their orders; then the free
 * tables (a walk-in sits down: tap it, then the dishes). Dining always shows, even with none open
 * (its panel says when free tables still have an earlier day's bill).
 */
export function TablesStrip({
     tables,
     free,
     current,
     copy,
     desk,
     locale,
     tablesOn = true,
}: {
     tables: DeskTable[]
     free: FreeTable[]
     /** The chosen ticket: a visit, a free table, or the new sale */
     current: { visit: number } | { table: number } | 'new'
     copy: BillingContent['pos']
     desk: BillingContent['desk']
     locale: Locale
     /** Settings → Kitchen & service "Tables on the POS": off = no Dining chip unless a table has a bill */
     tablesOn?: boolean
}) {
     const here = current === 'new' ? {} : current
     const onVisit = 'visit' in here ? here.visit : null
     const onTable = 'table' in here ? here.table : null
     const digits = (n: number) => localizeDigits(String(n), locale)

     const group = (kind: Kind) => {
          const list = tables.filter((t) => kindOf(t) === kind)
          // Dining stays (tables on): its panel lists every table (free ones to start an order)
          if (!list.length && (kind !== 'dining' || !tablesOn)) return null
          const toPay = list.filter(waiting).length
          // The visit on the ticket now, if it is one of these: the chip shows it
          const mine = list.find((t) => t.sessionId === onVisit)
          return (
               <li key={kind} className="shrink-0">
                    <Link
                         href={posHref({ ...here, panel: kind })}
                         scroll={false}
                         aria-current={mine ? true : undefined}
                         className={cn(
                              chip(Boolean(mine)),
                              kind === 'earlier' && !mine && 'border-error/40 bg-error/5',
                         )}
                    >
                         <span
                              className={cn(
                                   TILE,
                                   'relative text-white',
                                   kind === 'earlier' ? 'bg-error' : 'bg-brand-700',
                              )}
                         >
                              {kind === 'dining' ? (
                                   <UtensilsCrossed aria-hidden className="size-4" />
                              ) : kind === 'takeaway' ? (
                                   <ShoppingBag aria-hidden className="size-4" />
                              ) : (
                                   <History aria-hidden className="size-4" />
                              )}
                              {kind !== 'earlier' && toPay > 0 && (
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
                                   {kind === 'dining'
                                        ? copy.saleType.dining
                                        : kind === 'takeaway'
                                          ? copy.takeaway
                                          : copy.earlier}
                                   {kind === 'earlier' && (
                                        <span className="tabular font-medium text-error">
                                             {' '}
                                             · {earlierDays(tables, locale)}
                                        </span>
                                   )}
                              </span>
                              <span
                                   className={cn(
                                        'tabular block text-xs',
                                        kind === 'earlier'
                                             ? 'font-medium text-error'
                                             : !mine && toPay > 0
                                               ? 'font-medium text-ink'
                                               : 'text-ink-2',
                                   )}
                              >
                                   {mine
                                        ? `${mine.takeaway ? `#${mine.short}` : mine.label} · ${usd(mine.total)}`
                                        : kind !== 'earlier' && toPay > 0
                                          ? interpolate(copy.toPay, { count: digits(toPay) })
                                          : plural(locale, list.length, copy.open)}
                              </span>
                         </span>
                         <ChevronRight aria-hidden className="size-4 text-ink-3" />
                    </Link>
               </li>
          )
     }
     const groups = [group('dining'), group('takeaway'), group('earlier')].filter(Boolean)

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
                    {free.length > 0 && (
                         <li aria-hidden className="mx-1 h-8 w-px shrink-0 bg-line" />
                    )}
                    {free.map((t) => (
                         <li key={t.tableId} className="shrink-0">
                              <FreeChip
                                   table={t}
                                   on={onTable === t.tableId}
                                   copy={copy}
                                   desk={desk}
                              />
                         </li>
                    ))}
               </ul>
          </nav>
     )
}

/** A free table (dashed): tap it, then the dishes */
function FreeChip({
     table,
     on,
     copy,
     desk,
     wide = false,
}: {
     table: FreeTable
     on: boolean
     copy: BillingContent['pos']
     desk: BillingContent['desk']
     wide?: boolean
}) {
     return (
          <Link
               href={posHref({ table: table.tableId })}
               scroll={false}
               aria-current={on || undefined}
               aria-label={`${interpolate(desk.table, { label: table.label })} · ${copy.free}`}
               className={cn(chip(on), 'border-dashed', wide && 'w-full')}
          >
               <span className={cn(TILE, 'bg-paper text-ink-2 group-hover:text-ink')}>
                    {table.label}
               </span>
               <span className="text-xs text-ink-2">{copy.free}</span>
          </Link>
     )
}

// One line per text: chips never wrap, the row scrolls instead
/** A chip's square at its start (icon or table label); also on the offline register */
export const TILE = 'flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold'
const ON = 'border-brand-700 bg-brand-50 ring-2 ring-brand-700/15'
const OFF = 'border-line bg-white hover:border-brand-700/40 hover:bg-paper'
/** A chip of the strip, picked or not; also on the offline register */
export const chip = (on: boolean) =>
     cn(
          'group flex h-14 items-center gap-3 rounded-2xl border pr-4 pl-2 text-sm whitespace-nowrap transition-colors',
          on ? ON : OFF,
     )

/**
 * The Dining / Takeaway / Earlier days panel (`panel=…`): those open visits, the ones waiting to
 * pay first (bill requested / not paid yet), then by when they started. Tap one: its ticket. Earlier
 * days rows show their date ("2 Dec · Since 9:20").
 */
export function VisitList({
     kind,
     tables,
     free = [],
     held = [],
     current,
     locale,
     copy,
     desk,
}: {
     kind: Kind
     tables: DeskTable[]
     /** Dining: the free tables; how many of them also have an earlier day's unpaid bill */
     free?: FreeTable[]
     held?: HeldTable[]
     /** The visit on the ticket now */
     current: number | null
     locale: Locale
     copy: BillingContent['pos']
     desk: BillingContent['desk']
}) {
     const list = tables
          .filter((t) => kindOf(t) === kind)
          .sort((a, b) => Number(waiting(b)) - Number(waiting(a)))
     const others =
          kind === 'dining' && free.length + held.length > 0 ? (
               <section aria-label={copy.tables} className="space-y-2">
                    {free.length > 0 && (
                         <>
                              <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">
                                   {copy.tables}
                              </h3>
                              <ul className="grid grid-cols-2 gap-2">
                                   {free.map((t) => (
                                        <li key={t.tableId}>
                                             <FreeChip
                                                  table={t}
                                                  on={false}
                                                  copy={copy}
                                                  desk={desk}
                                                  wide
                                             />
                                        </li>
                                   ))}
                              </ul>
                         </>
                    )}
                    {/* An earlier day's bill on a free table: settled under Earlier days */}
                    {held.length > 0 && (
                         <p className="rounded-2xl border border-error/30 bg-error/5 px-4 py-3 text-sm text-ink">
                              {plural(locale, held.length, copy.held)}{' '}
                              <Link
                                   href={posHref({ panel: 'earlier' })}
                                   scroll={false}
                                   className="font-semibold whitespace-nowrap text-error hover:underline"
                              >
                                   {copy.heldOpen}
                              </Link>
                         </p>
                    )}
               </section>
          ) : null
     if (!list.length) {
          return (
               <div className="space-y-4">
                    <p className="text-sm text-ink-2">{plural(locale, 0, copy.open)}</p>
                    {others}
               </div>
          )
     }
     return (
          <div className="space-y-3">
               {kind === 'earlier' && (
                    <p className="rounded-2xl border border-error/30 bg-error/5 px-4 py-3 text-sm text-ink">
                         {copy.earlierHint}
                    </p>
               )}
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
                                   {t.requestedWith
                                        ? desk.requestedWith[t.requestedWith]
                                        : desk.requested}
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
                                             {t.eatIn ? (
                                                  <UtensilsCrossed aria-hidden className="size-4" />
                                             ) : t.takeaway ? (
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
                                                  {t.earlier &&
                                                       `${formatDay(new Date(t.startedAt), locale)} · `}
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
               {others}
          </div>
     )
}

/**
 * Above the strip (and all that's left of it when folded away): "Tables · 10 open · 2 to pay", or
 * "Open sales · …" with tables off. To pay = every sale waiting for the cashier, as on the chips:
 * a table that asked for its bill, a Takeaway or Dine-in sale not paid yet.
 */
export function TablesSummary({
     tables,
     locale,
     copy,
     tablesOn = true,
}: {
     tables: DeskTable[]
     locale: Locale
     copy: BillingContent['pos']
     tablesOn?: boolean
}) {
     // Today's only: what was left from earlier days has its own chip
     const today = tables.filter((t) => !t.earlier)
     const toPay = today.filter(waiting).length
     return (
          <p className="tabular text-xs text-ink-2">
               <span className="font-semibold text-ink">
                    {tablesOn ? copy.tables : copy.openSales}
               </span>{' '}
               · {plural(locale, today.length, copy.open)}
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
