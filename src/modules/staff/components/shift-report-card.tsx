'use client'

import { Printer, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import type { StaffContent } from '@/i18n/en/staff'
import {
     formatDate,
     formatDateTime,
     formatMoney,
     interpolate,
     localizeDigits,
} from '@/shared/i18n/format'
import { PaperStyle } from '@/shared/components/ui/paper-style'
import type { Locale } from '@/shared/i18n/locales'
import { pickText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'

import type { PaymentMethod } from '@/modules/billing/rules'

import type { ShiftCloser } from '../collections/staff-shifts/constants'
import type { TakenRow } from '../logic/money-taken'
import { drawerGap, drawerOff } from '../logic/shift-drawer'
import type { ShiftReport } from '../logic/shift-sales'
import { clockLabel, durationLabel } from './staff-ui'
import { TakenList } from './taken-list'

export type ReportShift = {
     /** The shift's id (View report loads its transactions) */
     id?: number
     businessDay: string
     shiftName: string
     clockIn: number
     clockOut: number | null
     report: ShiftReport | null
     closedBy: ShiftCloser | null | undefined
}

type Row = { label: string; value: string; strong?: boolean; tone?: 'bad' | 'good' }
type Section = { key: string; title: string; rows: Row[] }

const money = (v: number) => formatMoney(v, 'USD', { cents: true })
const riel = (v: number) => formatMoney(v, 'KHR')
/** "$50.00 · ៛40,000", or the dollars alone */
const pair = (usd: number, khr: number) => (khr > 0 ? `${money(usd)} · ${riel(khr)}` : money(usd))

/**
 * The report's sections (Time · Sales · Money taken · Cash drawer · Top items), shared by the card
 * and its printed slip. Reports saved before 2026-12-15 lack gross, discounts, the drawer and the
 * dishes: those rows are left out.
 */
function sectionsOf(
     shift: ReportShift,
     r: ShiftReport,
     m: StaffContent,
     locale: Locale,
     methods: Record<PaymentMethod, string>,
): Section[] {
     const copy = m.report
     const count = (v: number) => localizeDigits(v, locale)
     const late =
          r.lateMinutes > 0
               ? ` · ${interpolate(m.myShift.late, { minutes: count(r.lateMinutes) })}`
               : ''
     const early =
          r.earlyMinutes > 0
               ? ` · ${interpolate(m.myShift.early, { minutes: count(r.earlyMinutes) })}`
               : ''
     const sections: Section[] = [
          {
               key: 'time',
               title: copy.timeTitle,
               rows: [
                    {
                         label: copy.time,
                         value: `${clockLabel(shift.clockIn, locale)} – ${shift.clockOut ? clockLabel(shift.clockOut, locale) : copy.open}`,
                    },
                    {
                         label: copy.worked,
                         value: `${durationLabel(r.workedMinutes, m, locale)}${late}${early}`,
                    },
                    {
                         label: copy.breaks,
                         value: `${count(r.breaks)} · ${durationLabel(r.breakMinutes, m, locale)}`,
                    },
               ],
          },
          {
               key: 'sales',
               title: copy.salesTitle,
               rows: [
                    { label: copy.served, value: count(r.served) },
                    ...(r.gross !== undefined
                         ? [{ label: copy.gross, value: money(r.gross) }]
                         : []),
                    ...(r.discounts
                         ? [
                                {
                                     label: interpolate(copy.discounts, {
                                          count: count(r.discounts),
                                     }),
                                     value: `−${money(r.discounted ?? 0)}`,
                                },
                           ]
                         : []),
                    { label: copy.net, value: money(r.net), strong: true },
                    ...(r.serviceCharge > 0
                         ? [{ label: copy.service, value: money(r.serviceCharge) }]
                         : []),
                    ...(r.vat > 0 ? [{ label: copy.vat, value: money(r.vat) }] : []),
                    { label: copy.total, value: money(r.total) },
                    ...(r.cancelled > 0
                         ? [
                                {
                                     label: copy.cancelled,
                                     value: `${count(r.cancelled)} · ${money(r.cancelledValue)}`,
                                },
                           ]
                         : []),
               ],
          },
     ]
     // The money they took (reports saved before 2026-12-04 have none)
     if (r.money && (r.money.payments > 0 || r.money.refunds > 0)) {
          sections.push({
               key: 'money',
               title: copy.moneyTitle,
               rows: [
                    ...r.money.byMethod.map((x) => ({
                         label:
                              x.count === undefined
                                   ? methods[x.method]
                                   : interpolate(copy.method, {
                                          method: methods[x.method],
                                          count: count(x.count),
                                     }),
                         value: money(x.total),
                    })),
                    ...(r.money.refunds > 0
                         ? [
                                {
                                     label: `${copy.refunds} (${count(r.money.refunds)})`,
                                     value: `−${money(r.money.refunded)}`,
                                },
                           ]
                         : []),
                    { label: copy.netTaken, value: money(r.money.net), strong: true },
               ],
          })
     }
     const d = r.drawer
     if (d) {
          const off = drawerOff(d)
          const { short, text: diff } = drawerGap(d)
          sections.push({
               key: 'drawer',
               title: copy.drawerTitle,
               rows: [
                    { label: copy.float, value: pair(d.float, d.floatKhr) },
                    { label: copy.cashSales, value: money(d.cashSales) },
                    ...(d.payIns > 0 ? [{ label: copy.payIns, value: money(d.payIns) }] : []),
                    ...(d.paidOut > 0
                         ? [{ label: copy.paidOut, value: `−${money(d.paidOut)}` }]
                         : []),
                    { label: copy.expected, value: money(d.expected) },
                    { label: copy.counted, value: pair(d.counted, d.countedKhr) },
                    off
                         ? {
                                label: short ? copy.short : copy.over,
                                value: diff,
                                strong: true,
                                tone: 'bad',
                           }
                         : { label: copy.balanced, value: money(0), strong: true, tone: 'good' },
               ],
          })
     }
     if (r.topItems?.length) {
          sections.push({
               key: 'items',
               title: copy.itemsTitle,
               rows: r.topItems.map((item) => ({
                    label: item.name ? pickText(item.name, locale) : '—',
                    value: `×${count(item.quantity)}`,
               })),
          })
     }
     return sections
}

/**
 * The end-of-shift report (Module 12 spec §1; redesigned 2026-12-15): who, where and when, three
 * key numbers (net sales, orders, money taken), a warning when the cash drawer was short or over,
 * then Time · Sales · Money taken · Cash drawer · Top items, as saved when the shift closed.
 * "Print slip" prints an 80 mm slip of it with signature lines (the `data-printing` print rule).
 */
export function ShiftReportCard({
     staffName,
     shift,
     methods,
     transactions,
}: {
     staffName: string
     shift: ReportShift
     /** Each payment and refund they took in it (null: still loading; absent: not shown) */
     transactions?: TakenRow[] | null
     /** The payment methods' names (billing's texts) */
     methods: Record<PaymentMethod, string>
}) {
     const { m, locale } = useTranslations('staff')
     const copy = m.report
     const ref = useRef<HTMLElement>(null)
     const [printing, setPrinting] = useState(false)
     const r = shift.report
     const count = (v: number) => localizeDigits(v, locale)

     // Printing: mark this card, add the slip's page size, print, then undo both
     useEffect(() => {
          const el = ref.current
          if (!printing || !el) return
          el.setAttribute('data-printing', '')
          const done = () => {
               el.removeAttribute('data-printing')
               setPrinting(false)
          }
          window.addEventListener('afterprint', done, { once: true })
          window.print()
          return () => window.removeEventListener('afterprint', done)
     }, [printing])

     const role = r?.place?.role ? m.roles[r.place.role] : ''
     const day = formatDate(`${shift.businessDay}T12:00:00Z`, locale)
     const hours = `${clockLabel(shift.clockIn, locale)} – ${shift.clockOut ? clockLabel(shift.clockOut, locale) : copy.open}`
     const where = r?.place ? `${r.place.restaurant} · ${r.place.outlet}` : ''
     const subtitle = [role, shift.shiftName].filter(Boolean).join(' · ')
     const sections = r ? sectionsOf(shift, r, m, locale, methods) : []
     const d = r?.drawer
     const off = d && drawerOff(d) ? d : null
     const { short: offShort, text: offAmount } = off ? drawerGap(off) : { short: false, text: '' }

     const tiles = r
          ? [
                 {
                      key: 'net',
                      label: copy.net,
                      value: money(r.net),
                      note: r.gross !== undefined ? copy.afterDiscounts : '',
                 },
                 {
                      key: 'orders',
                      label: copy.orders,
                      value: count(r.served),
                      note:
                           r.served > 0
                                ? interpolate(copy.average, { amount: money(r.net / r.served) })
                                : '',
                 },
                 ...(r.money
                      ? [
                             {
                                  key: 'taken',
                                  label: copy.netTaken,
                                  value: money(r.money.net),
                                  note: interpolate(copy.billsPaid, {
                                       count: count(r.money.bills),
                                  }),
                             },
                        ]
                      : []),
            ]
          : []

     return (
          <article
               ref={ref}
               data-testid="shift-report"
               className="overflow-hidden rounded-2xl border border-line bg-white print:overflow-visible print:rounded-none"
          >
               {printing && <PaperStyle />}

               {/* On screen */}
               <div className="print:hidden">
                    <header className="flex items-start justify-between gap-3 bg-brand-700 p-4 text-white">
                         <div className="min-w-0">
                              <p className="text-[11px] font-bold tracking-wider text-brand-100 uppercase">
                                   {copy.title}
                              </p>
                              <h3 className="truncate text-lg font-semibold">{staffName}</h3>
                              {subtitle && <p className="text-sm text-brand-100">{subtitle}</p>}
                              <p className="mt-1 text-xs text-brand-100">
                                   {[where, day].filter(Boolean).join(' — ')} · {hours}
                              </p>
                              {shift.closedBy && (
                                   <p className="text-xs text-brand-100">
                                        {copy.closedBy[shift.closedBy]}
                                   </p>
                              )}
                         </div>
                         <button
                              type="button"
                              onClick={() => setPrinting(true)}
                              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/40 px-3 text-sm font-semibold text-white hover:bg-white/10"
                         >
                              <Printer aria-hidden className="size-4" />
                              {copy.printSlip}
                         </button>
                    </header>

                    <div className="space-y-4 p-4">
                         {tiles.length > 0 && (
                              <div
                                   className={cn(
                                        'grid gap-2',
                                        tiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2',
                                   )}
                              >
                                   {tiles.map((tile) => (
                                        <div
                                             key={tile.key}
                                             data-tile={tile.key}
                                             className="min-w-0 rounded-xl bg-paper p-2.5"
                                        >
                                             <p className="truncate text-xs text-ink-3">
                                                  {tile.label}
                                             </p>
                                             <p className="tabular truncate text-base font-bold text-ink">
                                                  {tile.value}
                                             </p>
                                             {tile.note && (
                                                  <p className="truncate text-[11px] text-ink-3">
                                                       {tile.note}
                                                  </p>
                                             )}
                                        </div>
                                   ))}
                              </div>
                         )}

                         {off && (
                              <div
                                   role="status"
                                   data-testid="cash-off"
                                   className={cn(
                                        'flex items-start gap-2 rounded-xl border p-3 text-sm',
                                        offShort
                                             ? 'border-error/30 bg-error/10 text-error'
                                             : 'border-saffron-300 bg-saffron-50 text-saffron-600',
                                   )}
                              >
                                   <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                                   <div>
                                        <p className="font-semibold">
                                             {interpolate(
                                                  offShort ? copy.cashShort : copy.cashOver,
                                                  {
                                                       amount: offAmount,
                                                  },
                                             )}
                                        </p>
                                        <p className="text-ink-2">
                                             {interpolate(copy.cashCheck, {
                                                  counted: money(off.counted),
                                                  expected: money(off.expected),
                                             })}
                                        </p>
                                   </div>
                              </div>
                         )}

                         {sections.map((section) => (
                              <section key={section.key} data-section={section.key}>
                                   <h4 className="mb-1 text-[11px] font-bold tracking-wider text-brand-700 uppercase">
                                        {section.title}
                                   </h4>
                                   <dl className="divide-y divide-line text-sm">
                                        {section.rows.map((row) => (
                                             <div
                                                  key={row.label}
                                                  className="flex justify-between gap-4 py-1.5"
                                             >
                                                  <dt className="text-ink-3">{row.label}</dt>
                                                  <dd
                                                       className={cn(
                                                            'tabular text-right text-ink',
                                                            row.strong
                                                                 ? 'font-bold'
                                                                 : 'font-medium',
                                                            row.tone === 'bad' && 'text-error',
                                                            row.tone === 'good' && 'text-success',
                                                       )}
                                                  >
                                                       {row.value}
                                                  </dd>
                                             </div>
                                        ))}
                                   </dl>
                              </section>
                         ))}

                         {transactions !== undefined && (
                              <div>
                                   <h4 className="mb-2 text-sm font-semibold text-ink">
                                        {m.taken.title}
                                        {transactions &&
                                             transactions.length > 0 &&
                                             ` (${count(transactions.length)})`}
                                   </h4>
                                   {transactions === null ? (
                                        <p className="text-sm text-ink-3">{m.taken.loading}</p>
                                   ) : (
                                        <div className="overflow-hidden rounded-xl border border-line">
                                             <TakenList
                                                  rows={transactions}
                                                  methods={methods}
                                                  paged={false}
                                             />
                                        </div>
                                   )}
                              </div>
                         )}
                    </div>
               </div>

               {/* The printed slip (80 or 58 mm: this device's paper) */}
               <div className="hidden text-[12px] leading-snug text-ink print:block">
                    <div className="border-b border-dashed border-ink pb-2 text-center">
                         {where && <p className="font-bold">{where}</p>}
                         <p className="font-bold uppercase">{copy.title}</p>
                         <p>
                              {staffName}
                              {subtitle && ` · ${subtitle}`}
                         </p>
                         <p>
                              {day} · {hours}
                         </p>
                         {shift.closedBy && <p>{copy.closedBy[shift.closedBy]}</p>}
                    </div>
                    {sections.map((section) => (
                         <div
                              key={section.key}
                              className="border-b border-dashed border-ink py-1.5"
                         >
                              <p className="font-bold uppercase">{section.title}</p>
                              {section.rows.map((row) => (
                                   <p
                                        key={row.label}
                                        className={cn(
                                             'flex justify-between gap-2',
                                             row.strong && 'font-bold',
                                        )}
                                   >
                                        <span>{row.label}</span>
                                        <span className="tabular text-right">{row.value}</span>
                                   </p>
                              ))}
                         </div>
                    ))}
                    {off && (
                         <p className="border-b border-dashed border-ink py-1.5 text-center font-bold">
                              {interpolate(offShort ? copy.cashShort : copy.cashOver, {
                                   amount: offAmount,
                              })}
                         </p>
                    )}
                    <div className="space-y-6 pt-8">
                         {[copy.staffSign, copy.managerSign].map((label) => (
                              <p key={label} className="border-t border-ink pt-1 text-center">
                                   {label}
                              </p>
                         ))}
                    </div>
                    {/* Only while printing: the server and the browser would show different times */}
                    {printing && (
                         <p className="pt-3 text-center text-[10px]">
                              {interpolate(copy.printed, {
                                   time: formatDateTime(new Date(), locale),
                              })}
                         </p>
                    )}
               </div>
          </article>
     )
}
