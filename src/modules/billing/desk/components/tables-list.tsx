import Link from 'next/link'

import type { BillingContent } from '@/i18n/en/billing'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, plural } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import type { DeskTable } from '../data'

/** Left pane (guide p.14 "Active tables"): tables with an open visit, bill requested first */
export function TablesList({
     tables,
     currentId,
     locale,
     copy,
}: {
     tables: DeskTable[]
     currentId: number | null
     locale: Locale
     copy: BillingContent['desk']
}) {
     return (
          <section
               aria-labelledby="pay-tables"
               className="self-start rounded-3xl border border-line bg-white"
          >
               <h2
                    id="pay-tables"
                    className="border-b border-line px-4 py-3 font-semibold text-ink"
               >
                    {copy.tables}
               </h2>
               {tables.length ? (
                    <ul className="divide-y divide-line">
                         {tables.map((t) => (
                              <li key={t.sessionId}>
                                   <Link
                                        href={`${APP_ROUTES.billing}?visit=${t.sessionId}`}
                                        aria-current={currentId === t.sessionId || undefined}
                                        className={cn(
                                             'flex items-center gap-3 px-4 py-3 hover:bg-paper',
                                             currentId === t.sessionId && 'bg-brand-50',
                                        )}
                                   >
                                        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-sm font-bold text-white">
                                             {t.label}
                                        </span>
                                        <span className="min-w-0 flex-1 text-sm">
                                             <span className="block font-semibold text-ink">
                                                  {interpolate(copy.table, { label: t.label })}
                                             </span>
                                             <span className="block text-xs text-ink-2">
                                                  {plural(locale, t.orders, copy.orders)} ·{' '}
                                                  {formatMoney(t.total, 'USD', { cents: true })}
                                             </span>
                                        </span>
                                        <span
                                             className={cn(
                                                  'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold',
                                                  t.requested
                                                       ? 'bg-saffron-100 text-ink'
                                                       : 'bg-paper text-ink-2',
                                             )}
                                        >
                                             {t.requested ? copy.requested : copy.dining}
                                        </span>
                                   </Link>
                              </li>
                         ))}
                    </ul>
               ) : (
                    <p className="px-4 py-6 text-sm text-ink-2">{copy.none}</p>
               )}
          </section>
     )
}
