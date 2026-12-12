import { Building2, ChartColumn, Clock, MapPin, Wallet } from 'lucide-react'

import { StatCard, StatNote, TrendNote } from '@/shared/components/ui/stat-card'
import { formatMoney, interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'

import type { ConsoleContent } from '@/i18n/messages'
import type { PlatformKpis } from '../server/platform'

/** The five numbers on top of the console (guide p.27). MRR arrives with subscriptions. */
export function KpiRow({
     kpis,
     m,
     locale,
}: {
     kpis: PlatformKpis
     m: ConsoleContent
     locale: Locale
}) {
     const n = (value: number) => localizeDigits(value, locale)
     const note = (text: string, tone: 'up' | 'alert' | 'muted' = 'muted') => (
          <StatNote tone={tone}>{text}</StatNote>
     )
     const days = kpis.oldestPendingDays

     return (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
               <StatCard
                    label={m.kpi.active}
                    value={n(kpis.active)}
                    icon={Building2}
                    footer={note(
                         interpolate(m.kpi.thisMonth, { count: n(kpis.activeThisMonth) }),
                         kpis.activeThisMonth ? 'up' : 'muted',
                    )}
               />
               <StatCard label={m.kpi.outlets} value={n(kpis.outletsLive)} icon={MapPin} />
               <StatCard label={m.kpi.mrr} value="—" icon={Wallet} footer={note(m.kpi.soon)} />
               <StatCard
                    label={m.kpi.gmv}
                    value={formatMoney(kpis.gmv)}
                    icon={ChartColumn}
                    footer={
                         <TrendNote
                              change={kpis.gmvChange}
                              label={m.kpi.gmvChange}
                              none={m.kpi.gmvNone}
                              locale={locale}
                         />
                    }
               />
               <StatCard
                    label={m.kpi.pending}
                    value={n(kpis.pending)}
                    icon={Clock}
                    footer={
                         days === null
                              ? note(m.kpi.noneWaiting)
                              : days === 0
                                ? note(m.kpi.oldestToday, 'alert')
                                : note(
                                       interpolate(m.kpi.oldest, {
                                            days: plural(locale, days, m.kpi.days),
                                       }),
                                       'alert',
                                  )
                    }
               />
          </div>
     )
}
