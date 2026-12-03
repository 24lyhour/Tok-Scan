import { CircleAlert, Coins, Wallet } from 'lucide-react'
import Link from 'next/link'

import type { ReportsContent } from '@/i18n/en/reports'
import { Note } from '@/shared/components/ui/note'
import { StatCard } from '@/shared/components/ui/stat-card'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import type { DrawerReportRow } from '../server/cash-drawers'
import { ReportCard } from './report-card'

type Currency = 'USD' | 'KHR'
const money = (v: number, currency: Currency) => formatMoney(v, currency, { cents: true })
const signed = (v: number, currency: Currency) =>
     v > 0 ? `+${money(v, currency)}` : v < 0 ? `−${money(-v, currency)}` : money(0, currency)
const kindOf = (v: number): 'even' | 'over' | 'short' => (v > 0 ? 'over' : v < 0 ? 'short' : 'even')
const TONE = {
     even: 'bg-success/10 text-brand-700',
     over: 'bg-info/10 text-info',
     short: 'bg-error/10 text-error',
} as const

/** Closed since dollars and Riel are kept apart (2026-12-03): it has a Riel side */
const split = (d: DrawerReportRow) => d.expectedKhr != null

/** A money cell: the dollars, and the Riel under them when the drawer keeps Riel */
function Pair({ usd, khr, show }: { usd: number; khr: number | null | undefined; show: boolean }) {
     return (
          <>
               <span className="block">{money(usd, 'USD')}</span>
               {show && <span className="block text-xs text-ink-2">{money(khr ?? 0, 'KHR')}</span>}
          </>
     )
}

/**
 * Sales Reports → Cash drawers (read only): every drawer opened on the days, with what it started
 * with, took and paid out, and what was counted at closing — dollars and Riel each on their own,
 * over / short per currency. Working the drawer (open, pay in / out, close) stays on the POS.
 */
export function DrawersReport({
     drawers,
     branches,
     stampOf,
     copy,
     locale,
}: {
     drawers: DrawerReportRow[]
     /** Branch names (several = a Branch column) */
     branches: Map<number, string>
     stampOf: (ms: number) => string
     copy: ReportsContent['drawers']
     locale: Locale
}) {
     const n = (v: number) => localizeDigits(v, locale)
     const closed = drawers.filter((d) => d.status === 'closed')
     const open = drawers.length - closed.length
     const usd = closed.reduce((t, d) => t + (d.difference ?? 0), 0)
     const khr = closed.reduce((t, d) => t + (d.differenceKhr ?? 0), 0)
     const short = closed.filter(
          (d) => (d.difference ?? 0) < 0 || (d.differenceKhr ?? 0) < 0,
     ).length
     const multi = branches.size > 1
     const cols = copy.columns
     const kpis = [
          {
               id: 'drawers',
               label: copy.kpi.drawers,
               icon: Wallet,
               value: n(drawers.length),
               note: interpolate(copy.kpiNotes.open, { count: n(open) }),
          },
          {
               id: 'usd',
               label: copy.kpi.usd,
               icon: Coins,
               value: signed(Math.round(usd * 100) / 100, 'USD'),
               note: copy.kpiNotes.together,
          },
          {
               id: 'khr',
               label: copy.kpi.khr,
               icon: Coins,
               value: signed(khr, 'KHR'),
               note: copy.kpiNotes.together,
          },
          {
               id: 'short',
               label: copy.kpi.short,
               icon: CircleAlert,
               value: n(short),
               note: copy.kpiNotes.short,
          },
     ]

     return (
          <div className="space-y-5">
               <ul aria-label={copy.title} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {kpis.map(({ id, label, icon, value, note }) => (
                         <li key={id} data-kpi={id}>
                              <StatCard
                                   label={label}
                                   icon={icon}
                                   value={value}
                                   footer={<p className="text-xs text-ink-3">{note}</p>}
                                   className="h-full"
                              />
                         </li>
                    ))}
               </ul>
               {drawers.length === 0 ? (
                    <Note>{copy.empty}</Note>
               ) : (
                    <ReportCard
                         title={copy.title}
                         action={
                              <Link
                                   href={APP_ROUTES.cashDrawer}
                                   className="font-semibold text-brand-700 hover:underline"
                              >
                                   {copy.manage}
                              </Link>
                         }
                    >
                         <div className="overflow-x-auto">
                              <table aria-label={copy.title} className="tabular w-full text-sm">
                                   <thead>
                                        <tr className="border-b border-line text-left text-xs text-ink-3">
                                             {multi && (
                                                  <th className="py-2 pr-3 font-medium">
                                                       {cols.branch}
                                                  </th>
                                             )}
                                             <th className="py-2 pr-3 font-medium">
                                                  {cols.opened}
                                             </th>
                                             <th className="py-2 pr-3 font-medium">
                                                  {cols.closed}
                                             </th>
                                             <th className="py-2 pr-3 text-right font-medium">
                                                  {cols.float}
                                             </th>
                                             <th className="py-2 pr-3 text-right font-medium">
                                                  {cols.cashSales}
                                             </th>
                                             <th className="py-2 pr-3 text-right font-medium">
                                                  {cols.moves}
                                             </th>
                                             <th className="py-2 pr-3 text-right font-medium">
                                                  {cols.expected}
                                             </th>
                                             <th className="py-2 pr-3 text-right font-medium">
                                                  {cols.counted}
                                             </th>
                                             <th className="py-2 font-medium">{cols.difference}</th>
                                        </tr>
                                   </thead>
                                   <tbody>
                                        {drawers.map((d) => {
                                             const riel = split(d)
                                             const chips: [Currency, number][] =
                                                  d.status !== 'closed'
                                                       ? []
                                                       : riel
                                                         ? [
                                                                ['USD', d.difference ?? 0],
                                                                ['KHR', d.differenceKhr ?? 0],
                                                           ]
                                                         : [['USD', d.difference ?? 0]]
                                             return (
                                                  <tr
                                                       key={d.id}
                                                       className="border-b border-line align-top last:border-0"
                                                  >
                                                       {multi && (
                                                            <td className="py-2 pr-3">
                                                                 {branches.get(d.outletId) ?? ''}
                                                            </td>
                                                       )}
                                                       <td className="py-2 pr-3 whitespace-nowrap">
                                                            {stampOf(
                                                                 new Date(d.openedAt).getTime(),
                                                            )}
                                                            <span className="block text-xs text-ink-2">
                                                                 {d.openedBy}
                                                            </span>
                                                       </td>
                                                       <td className="py-2 pr-3 whitespace-nowrap">
                                                            {d.closedAt ? (
                                                                 <>
                                                                      {stampOf(
                                                                           new Date(
                                                                                d.closedAt,
                                                                           ).getTime(),
                                                                      )}
                                                                      <span className="block text-xs text-ink-2">
                                                                           {d.closedBy}
                                                                      </span>
                                                                 </>
                                                            ) : (
                                                                 <span className="rounded-full bg-saffron-100 px-2 py-0.5 text-xs font-semibold text-ink">
                                                                      {copy.open}
                                                                 </span>
                                                            )}
                                                       </td>
                                                       <td className="py-2 pr-3 text-right">
                                                            <Pair
                                                                 usd={d.float}
                                                                 khr={d.floatKhr}
                                                                 show={riel || Boolean(d.floatKhr)}
                                                            />
                                                       </td>
                                                       {d.status === 'closed' ? (
                                                            <>
                                                                 <td className="py-2 pr-3 text-right">
                                                                      <Pair
                                                                           usd={d.cashSales ?? 0}
                                                                           khr={d.cashSalesKhr}
                                                                           show={riel}
                                                                      />
                                                                 </td>
                                                                 <td className="py-2 pr-3 text-right">
                                                                      <Pair
                                                                           usd={
                                                                                (d.payIns ?? 0) -
                                                                                (d.payOuts ?? 0) -
                                                                                (d.refunds ?? 0)
                                                                           }
                                                                           khr={
                                                                                (d.payInsKhr ?? 0) -
                                                                                (d.payOutsKhr ?? 0)
                                                                           }
                                                                           show={riel}
                                                                      />
                                                                 </td>
                                                                 <td className="py-2 pr-3 text-right">
                                                                      <Pair
                                                                           usd={d.expected ?? 0}
                                                                           khr={d.expectedKhr}
                                                                           show={riel}
                                                                      />
                                                                 </td>
                                                                 <td className="py-2 pr-3 text-right">
                                                                      <Pair
                                                                           usd={d.counted ?? 0}
                                                                           khr={d.countedKhr}
                                                                           show={riel}
                                                                      />
                                                                 </td>
                                                            </>
                                                       ) : (
                                                            <td
                                                                 colSpan={4}
                                                                 className="py-2 pr-3 text-right text-xs text-ink-2"
                                                            >
                                                                 {copy.stillOpen}
                                                            </td>
                                                       )}
                                                       <td className="py-2">
                                                            <span className="flex flex-wrap gap-1">
                                                                 {chips.map(([currency, diff]) => {
                                                                      const kind = kindOf(diff)
                                                                      return (
                                                                           <span
                                                                                key={currency}
                                                                                className={cn(
                                                                                     'rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                                                                                     TONE[kind],
                                                                                )}
                                                                           >
                                                                                {riel &&
                                                                                     `${currency === 'USD' ? copy.dollars : copy.riel} · `}
                                                                                {copy.diff[kind]}
                                                                                {diff !== 0 &&
                                                                                     ` ${signed(diff, currency)}`}
                                                                           </span>
                                                                      )
                                                                 })}
                                                            </span>
                                                            {d.note && (
                                                                 <span className="mt-1 block text-xs text-ink-2">
                                                                      {d.note}
                                                                 </span>
                                                            )}
                                                       </td>
                                                  </tr>
                                             )
                                        })}
                                   </tbody>
                              </table>
                         </div>
                         <p className="mt-3 text-xs text-ink-3">{copy.note}</p>
                    </ReportCard>
               )}
          </div>
     )
}
