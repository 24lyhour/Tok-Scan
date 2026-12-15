import type { BillingContent } from '@/i18n/en/billing'
import { TokScanTable } from '@/shared/components/tok-scan-table'
import { formatDate, formatTime } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import { differenceKind } from '../../logic/drawer'
import type { TodayDrawer, TodayDrawers } from '../data'
import { cashPair, DIFFERENCE_TONE, signedMoney } from './drawer-ui'

type Cash = { usd: number; khr: number }

const timeOf = (iso: string, locale: Locale) =>
     formatTime(clockAtRestaurant(new Date(iso)).time, locale)

/** "+$1.00 · −KHR 500" / "$0.00": over (+) or short (−), each currency on its own */
const signedPair = (c: Cash) =>
     [c.usd !== 0 || c.khr === 0 ? signedMoney(c.usd) : '', c.khr ? signedMoney(c.khr, 'KHR') : '']
          .filter(Boolean)
          .join(' · ')

/** The worse of the two (short beats over beats even), for the chip's colour */
const kindOf = (c: Cash) => {
     const kinds = [differenceKind(c.usd), differenceKind(c.khr)]
     return kinds.includes('short') ? 'short' : kinds.includes('over') ? 'over' : 'even'
}

/**
 * The owner's close-out (decided 2026-12-15): every cashier's drawer today at the branch — cash
 * sold, counted, over / short, left for the next shift, taken out — and the totals of all of them:
 * cash sales, over / short, taken out (to the owner / safe), still in the drawers.
 */
export function TodayDrawersCard({
     today,
     locale,
     copy,
}: {
     today: TodayDrawers
     locale: Locale
     copy: BillingContent['drawer']
}) {
     const { totals } = today
     const cols = copy.historyColumns
     const tiles: { id: string; label: string; value: string; tone?: string }[] = [
          {
               id: 'cash-sales',
               label: copy.todayCashSales,
               value: cashPair(totals.cashSales.usd, totals.cashSales.khr),
          },
          {
               id: 'over-short',
               label: copy.todayOverShort,
               value: signedPair(totals.overShort),
               tone: DIFFERENCE_TONE[kindOf(totals.overShort)],
          },
          {
               id: 'taken-out',
               label: copy.todayTakenOut,
               value: cashPair(totals.taken.usd, totals.taken.khr),
          },
          {
               id: 'in-drawers',
               label: copy.todayInDrawers,
               value: cashPair(totals.inDrawers.usd, totals.inDrawers.khr),
          },
     ]
     return (
          <section
               aria-labelledby="drawer-today"
               data-testid="drawer-today"
               className="space-y-4 rounded-3xl border border-line bg-white p-5"
          >
               <div>
                    <h2 id="drawer-today" className="font-semibold text-ink">
                         {copy.todayTitle}
                    </h2>
                    <p className="text-sm text-ink-2">{copy.todayHint}</p>
               </div>
               <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {tiles.map((t) => (
                         <div
                              key={t.id}
                              data-tile={t.id}
                              className={cn('rounded-2xl border border-line p-3', t.tone)}
                         >
                              <dt className="text-xs text-ink-3">{t.label}</dt>
                              <dd className="tabular mt-1 text-lg font-bold">{t.value}</dd>
                         </div>
                    ))}
               </dl>
               <TokScanTable<TodayDrawer>
                    caption={copy.todayTitle}
                    minWidth="52rem"
                    rows={today.rows}
                    rowKey={(r) => r.id}
                    empty={copy.todayNone}
                    columns={[
                         {
                              id: 'cashier',
                              header: cols.cashier,
                              cell: (r) => (
                                   <span className="font-semibold text-ink">
                                        {r.by}
                                        {r.stale && (
                                             <span className="ms-2 rounded-full bg-error/10 px-2 py-0.5 text-xs font-semibold text-error">
                                                  {formatDate(r.openedAt, locale)}
                                             </span>
                                        )}
                                   </span>
                              ),
                         },
                         {
                              id: 'time',
                              header: `${cols.opened} – ${cols.closed}`,
                              cell: (r) => (
                                   <span className="tabular whitespace-nowrap">
                                        {timeOf(r.openedAt, locale)} –{' '}
                                        {r.closedAt ? (
                                             timeOf(r.closedAt, locale)
                                        ) : (
                                             <span className="font-semibold text-brand-700">
                                                  {copy.todayOpen}
                                             </span>
                                        )}
                                   </span>
                              ),
                         },
                         {
                              id: 'float',
                              header: cols.float,
                              align: 'right',
                              cell: (r) => cashPair(r.float.usd, r.float.khr),
                         },
                         {
                              id: 'sales',
                              header: copy.todayCashSales,
                              align: 'right',
                              cell: (r) => cashPair(r.cashSales.usd, r.cashSales.khr),
                         },
                         {
                              id: 'expected',
                              header: cols.expected,
                              align: 'right',
                              cell: (r) => cashPair(r.expected.usd, r.expected.khr),
                         },
                         {
                              id: 'counted',
                              header: cols.counted,
                              align: 'right',
                              cell: (r) =>
                                   r.counted ? cashPair(r.counted.usd, r.counted.khr) : '–',
                         },
                         {
                              id: 'difference',
                              header: cols.difference,
                              cell: (r) =>
                                   r.difference ? (
                                        <span
                                             className={cn(
                                                  'tabular inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                                                  DIFFERENCE_TONE[kindOf(r.difference)],
                                             )}
                                        >
                                             {signedPair(r.difference)}
                                        </span>
                                   ) : (
                                        '–'
                                   ),
                         },
                         {
                              id: 'left',
                              header: copy.colLeft,
                              align: 'right',
                              cell: (r) => (r.left ? cashPair(r.left.usd, r.left.khr) : '–'),
                         },
                         {
                              id: 'taken',
                              header: copy.colTaken,
                              align: 'right',
                              cell: (r) => (r.taken ? cashPair(r.taken.usd, r.taken.khr) : '–'),
                         },
                    ]}
               />
          </section>
     )
}
