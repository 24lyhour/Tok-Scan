import type { ReportsContent } from '@/i18n/messages'
import { formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import type { Amounts } from '../logic/sales-summary'
import type { ShiftTotal } from '../logic/shift-breakdown'

/** Each shift's colour in the bar and on its card — told apart by lightness, not hue alone */
const SWATCHES = [
     'bg-brand-300',
     'bg-brand-700',
     'bg-saffron-500',
     'bg-brand-500',
     'bg-brand-900',
     'bg-saffron-300',
] as const

/**
 * Reports → Sales summary → "Sales by shift" (decided 2026-12-15): one card per shift with its
 * hours, net sales, orders, average, collected and cancelled; a bar of each one's share of net
 * sales; the busiest one marked; the period's totals underneath. Shown for two shifts or more.
 */
export function ShiftBreakdown({
     shifts,
     total,
     nameOf,
     hoursOf,
     subtitle,
     copy,
     columns,
     locale,
}: {
     shifts: readonly ShiftTotal[]
     total: Amounts
     /** A shift's name in the reader's language ("All day", "Outside shifts", "Morning") */
     nameOf: (token: string) => string
     /** "06:00–11:00", or '' when the branches don't share its hours */
     hoursOf: (token: string) => string
     /** The days and branch(es) shown, e.g. "15 Dec 2026 · Main" */
     subtitle: string
     copy: ReportsContent['sales']['byShift']
     columns: ReportsContent['sales']['columns']
     locale: Locale
}) {
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const n = (v: number) => localizeDigits(v, locale)
     const minus = (v: number) => (v ? `−${money(v)}` : money(0))
     const swatch = (i: number) => SWATCHES[i % SWATCHES.length]!
     const label = shifts
          .map((s) => interpolate(copy.share, { name: nameOf(s.token), percent: n(s.share) }))
          .join(', ')

     return (
          <section
               aria-labelledby="sales-by-shift"
               data-testid="sales-by-shift"
               className="space-y-5 rounded-2xl bg-white p-5 shadow-card ring-1 ring-line"
          >
               <header className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                         <h2 id="sales-by-shift" className="text-base font-semibold text-ink">
                              {copy.title}
                         </h2>
                         <p className="text-sm text-ink-2">{subtitle}</p>
                    </div>
                    <div className="text-right">
                         <p className="text-xs text-ink-2">{columns.total}</p>
                         <p className="tabular text-2xl font-bold text-brand-700">
                              {money(total.total)}
                         </p>
                    </div>
               </header>

               {/* Each shift's share of net sales */}
               <div>
                    <div
                         role="img"
                         aria-label={label}
                         className="flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-paper"
                    >
                         {shifts.map((s, i) =>
                              s.share > 0 ? (
                                   <div
                                        key={s.token}
                                        className={swatch(i)}
                                        style={{ width: `${s.share}%` }}
                                   />
                              ) : null,
                         )}
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-2">
                         {shifts.map((s, i) => (
                              <li key={s.token} className="inline-flex items-center gap-1.5">
                                   <span
                                        aria-hidden
                                        className={cn('size-2.5 rounded-sm', swatch(i))}
                                   />
                                   {interpolate(copy.share, {
                                        name: nameOf(s.token),
                                        percent: n(s.share),
                                   })}
                              </li>
                         ))}
                    </ul>
               </div>

               <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {shifts.map((s, i) => (
                         <li
                              key={s.token}
                              data-shift={s.token}
                              className={cn(
                                   'flex flex-col gap-3.5 rounded-2xl p-4',
                                   s.busiest
                                        ? 'bg-brand-50 ring-2 ring-brand-700'
                                        : 'ring-1 ring-line',
                              )}
                         >
                              <div className="flex items-start justify-between gap-2">
                                   <div className="min-w-0">
                                        <p className="font-bold text-ink">{nameOf(s.token)}</p>
                                        {hoursOf(s.token) && (
                                             <p className="tabular text-xs text-ink-2">
                                                  {hoursOf(s.token)}
                                             </p>
                                        )}
                                   </div>
                                   {s.busiest ? (
                                        <span className="shrink-0 rounded-full bg-brand-700 px-2.5 py-1 text-xs font-bold text-white">
                                             {copy.busiest}
                                        </span>
                                   ) : (
                                        <span
                                             aria-hidden
                                             className={cn('mt-1 size-3 rounded', swatch(i))}
                                        />
                                   )}
                              </div>
                              <div>
                                   <p className="text-xs text-ink-2">{columns.net}</p>
                                   <p className="tabular text-2xl font-bold text-ink">
                                        {money(s.net)}
                                   </p>
                              </div>
                              <dl
                                   className={cn(
                                        'grid grid-cols-2 gap-2.5 border-t pt-3',
                                        s.busiest ? 'border-brand-100' : 'border-line',
                                   )}
                              >
                                   {[
                                        [columns.orders, n(s.orders)],
                                        [copy.average, s.orders ? money(s.net / s.orders) : '—'],
                                        [copy.collected, money(s.total)],
                                        [
                                             columns.cancelled,
                                             s.cancelled
                                                  ? `${n(s.cancelled)} · ${money(s.cancelledValue)}`
                                                  : n(0),
                                        ],
                                   ].map(([term, value]) => (
                                        <div key={term}>
                                             <dt className="text-xs text-ink-2">{term}</dt>
                                             <dd className="tabular text-sm font-semibold text-ink">
                                                  {value}
                                             </dd>
                                        </div>
                                   ))}
                              </dl>
                         </li>
                    ))}
               </ul>

               {/* The period, all shifts together */}
               <dl className="grid grid-cols-2 gap-3 rounded-xl bg-paper px-4 py-3.5 sm:grid-cols-5">
                    {[
                         [copy.allShifts, money(total.net)],
                         [columns.orders, n(total.orders)],
                         [columns.discounts, minus(total.discounts)],
                         [columns.refunds, minus(total.refunds)],
                         [columns.total, money(total.total)],
                    ].map(([term, value], i) => (
                         <div key={term}>
                              <dt className="text-xs text-ink-2">{term}</dt>
                              <dd
                                   className={cn(
                                        'tabular font-semibold',
                                        i === 4 ? 'text-brand-700' : 'text-ink',
                                   )}
                              >
                                   {value}
                              </dd>
                         </div>
                    ))}
               </dl>
          </section>
     )
}
