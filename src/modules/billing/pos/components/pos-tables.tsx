import Link from 'next/link'

import type { BillingContent } from '@/i18n/en/billing'
import { formatMoney, plural } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import type { DeskTable } from '../../desk/data'
import { type PosFilter, POS_FILTERS, posHref } from '../href'
import { visitName } from '../name'

/**
 * Left pane (guide p.14 "Active tables · 8 open"): All / To pay / Dining, then each table with an
 * open visit — number tile, Bill requested or Dining, its orders and running bill.
 */
export function PosTables({
     tables,
     currentVisit,
     show,
     locale,
     copy,
     desk,
}: {
     tables: DeskTable[]
     /** The chosen visit */
     currentVisit: number | null
     show: PosFilter
     locale: Locale
     copy: BillingContent['pos']
     desk: BillingContent['desk']
}) {
     const toPay = tables.filter((t) => t.requested).length
     const shown = tables.filter((t) =>
          show === 'pay' ? t.requested : show === 'dining' ? !t.requested : true,
     )
     const count = (f: PosFilter) =>
          f === 'pay' ? toPay : f === 'dining' ? tables.length - toPay : tables.length
     return (
          <section
               aria-labelledby="pos-tables"
               className="self-start rounded-3xl border border-line bg-white"
          >
               <div className="flex items-center gap-2 border-b border-line px-4 py-3">
                    <h2 id="pos-tables" className="font-semibold text-ink">
                         {copy.activeTables}
                    </h2>
                    <span className="tabular text-xs text-ink-2">
                         {plural(locale, tables.length, copy.open)}
                    </span>
               </div>
               <nav aria-label={copy.filter.label} className="flex gap-1 px-3 pt-3">
                    {POS_FILTERS.map((f) => (
                         <Link
                              key={f}
                              href={posHref({ visit: currentVisit ?? undefined, show: f })}
                              aria-current={show === f || undefined}
                              className={cn(
                                   'flex-1 rounded-lg px-2 py-1.5 text-center text-xs font-semibold',
                                   show === f
                                        ? 'bg-brand-700 text-white'
                                        : 'bg-paper text-ink-2 hover:text-ink',
                              )}
                         >
                              {copy.filter[f]} · <span className="tabular">{count(f)}</span>
                         </Link>
                    ))}
               </nav>
               {shown.length ? (
                    <ul className="space-y-2 p-3">
                         {shown.map((t) => {
                              const current = currentVisit === t.sessionId
                              return (
                                   <li key={t.sessionId}>
                                        <Link
                                             href={posHref({ visit: t.sessionId, show })}
                                             aria-current={current || undefined}
                                             className={cn(
                                                  'flex items-center gap-3 rounded-2xl border px-3 py-2.5 hover:bg-paper',
                                                  current
                                                       ? 'border-brand-700 bg-brand-50'
                                                       : 'border-line',
                                             )}
                                        >
                                             <span
                                                  className={cn(
                                                       'flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold',
                                                       t.requested
                                                            ? 'bg-saffron-500 text-ink'
                                                            : 'bg-brand-700 text-white',
                                                  )}
                                             >
                                                  {t.takeaway ? copy.takeawayTag : t.label}
                                             </span>
                                             <span className="min-w-0 flex-1 text-sm">
                                                  <span className="block font-semibold text-ink">
                                                       {visitName(t, { pos: copy, desk })}
                                                  </span>
                                                  <span className="block text-xs text-ink-2">
                                                       {t.requested
                                                            ? desk.requested
                                                            : t.prepaid
                                                              ? copy.prepaid
                                                              : desk.dining}{' '}
                                                       · {plural(locale, t.orders, desk.orders)}
                                                  </span>
                                             </span>
                                             <span className="tabular shrink-0 text-sm font-semibold text-ink">
                                                  {formatMoney(t.total, 'USD', { cents: true })}
                                             </span>
                                        </Link>
                                   </li>
                              )
                         })}
                    </ul>
               ) : (
                    <p className="px-4 py-6 text-sm text-ink-2">
                         {tables.length ? desk.none : copy.noneOpen}
                    </p>
               )}
          </section>
     )
}
