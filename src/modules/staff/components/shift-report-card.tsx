'use client'

import { Printer } from 'lucide-react'
import { useRef } from 'react'

import { useTranslations } from '@/i18n/client'
import { formatDate, formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'

import type { PaymentMethod } from '@/modules/billing/rules'

import type { ShiftCloser } from '../collections/staff-shifts/constants'
import type { TakenRow } from '../logic/money-taken'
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

/**
 * The end-of-shift report (Module 12 spec §1): time worked, breaks and the person's sales, as saved
 * when the shift closed. "Print" prints this card only (the `data-printing` print rule).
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
     const r = shift.report
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const count = (v: number) => localizeDigits(v, locale)

     const print = () => {
          const el = ref.current
          if (!el) return
          el.setAttribute('data-printing', '')
          window.addEventListener('afterprint', () => el.removeAttribute('data-printing'), {
               once: true,
          })
          window.print()
     }

     const rows: [string, string][] = [
          [copy.staff, staffName],
          [copy.day, formatDate(`${shift.businessDay}T12:00:00Z`, locale)],
          ...(shift.shiftName ? [[copy.shift, shift.shiftName] as [string, string]] : []),
          [
               copy.time,
               `${clockLabel(shift.clockIn, locale)} – ${shift.clockOut ? clockLabel(shift.clockOut, locale) : copy.open}`,
          ],
     ]
     if (r) {
          const late =
               r.lateMinutes > 0
                    ? ` · ${interpolate(m.myShift.late, { minutes: count(r.lateMinutes) })}`
                    : ''
          const early =
               r.earlyMinutes > 0
                    ? ` · ${interpolate(m.myShift.early, { minutes: count(r.earlyMinutes) })}`
                    : ''
          rows.push(
               [copy.worked, `${durationLabel(r.workedMinutes, m, locale)}${late}${early}`],
               [copy.breaks, `${count(r.breaks)} · ${durationLabel(r.breakMinutes, m, locale)}`],
               [copy.served, count(r.served)],
               [copy.net, money(r.net)],
               [copy.service, money(r.serviceCharge)],
               [copy.vat, money(r.vat)],
               [copy.total, money(r.total)],
               [copy.cancelled, `${count(r.cancelled)} · ${money(r.cancelledValue)}`],
               [copy.steps, count(r.steps)],
          )
          // The money they took (reports saved before 2026-12-04 have none)
          if (r.money) {
               rows.push(
                    [copy.bills, count(r.money.bills)],
                    [copy.collected, money(r.money.collected)],
                    ...r.money.byMethod.map(
                         (x) => [`· ${methods[x.method]}`, money(x.total)] as [string, string],
                    ),
                    [copy.refunds, `${count(r.money.refunds)} · −${money(r.money.refunded)}`],
                    [copy.netTaken, money(r.money.net)],
               )
          }
     }

     return (
          <article ref={ref} className="rounded-2xl border border-line bg-white p-4">
               <header className="mb-3 flex items-start justify-between gap-3">
                    <div>
                         <h3 className="font-semibold text-ink">{copy.title}</h3>
                         {shift.closedBy && (
                              <p className="text-xs text-ink-3">{copy.closedBy[shift.closedBy]}</p>
                         )}
                    </div>
                    <button
                         type="button"
                         onClick={print}
                         className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-paper print:hidden"
                    >
                         <Printer aria-hidden className="size-4" />
                         {copy.print}
                    </button>
               </header>
               <dl className="divide-y divide-line text-sm">
                    {rows.map(([label, value]) => (
                         <div key={label} className="flex justify-between gap-4 py-1.5">
                              <dt className="text-ink-3">{label}</dt>
                              <dd
                                   className={
                                        label === copy.total || label === copy.netTaken
                                             ? 'tabular text-right font-bold text-ink'
                                             : 'tabular text-right font-medium text-ink'
                                   }
                              >
                                   {value}
                              </dd>
                         </div>
                    ))}
               </dl>
               {transactions !== undefined && (
                    <div className="mt-4">
                         <h4 className="mb-2 text-sm font-semibold text-ink">{m.taken.title}</h4>
                         {transactions === null ? (
                              <p className="text-sm text-ink-3">{m.taken.loading}</p>
                         ) : (
                              <div className="overflow-hidden rounded-xl border border-line">
                                   <TakenList rows={transactions} methods={methods} paged={false} />
                              </div>
                         )}
                    </div>
               )}
          </article>
     )
}
