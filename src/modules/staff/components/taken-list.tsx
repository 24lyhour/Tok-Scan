'use client'

import { useTranslations } from '@/i18n/client'
import type { PaymentMethod } from '@/modules/billing/rules'
import { TokScanTable } from '@/shared/components/tok-scan-table'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import type { TakenRow } from '../logic/money-taken'
import { clockLabel } from './staff-ui'

/**
 * Every payment and refund a person took (decided 2026-12-04): time, transaction, invoice (→ its
 * receipt), table / Takeaway / Dine-in, method, amount (refunds −). Paged on My shift; whole in
 * the printed end-of-shift report (`paged={false}`).
 */
export function TakenList({
     rows,
     methods,
     paged = true,
}: {
     rows: TakenRow[]
     /** The payment methods' names (billing's texts) */
     methods: Record<PaymentMethod, string>
     paged?: boolean
}) {
     const { m, locale } = useTranslations('staff')
     const copy = m.taken
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     return (
          <TokScanTable
               caption={copy.title}
               minWidth="34rem"
               paged={paged}
               rows={rows}
               rowKey={(r) => r.key}
               empty={copy.empty}
               columns={[
                    {
                         id: 'time',
                         header: copy.columns.time,
                         className: 'tabular whitespace-nowrap',
                         cell: (r) => clockLabel(r.at, locale),
                    },
                    {
                         id: 'number',
                         header: copy.columns.number,
                         className: 'tabular whitespace-nowrap',
                         cell: (r) => r.number,
                    },
                    {
                         id: 'invoice',
                         header: copy.columns.invoice,
                         className: 'tabular whitespace-nowrap',
                         cell: (r) =>
                              r.invoice ? (
                                   <a
                                        href={APP_ROUTES.receipt(r.invoice)}
                                        target="_blank"
                                        rel="noopener"
                                        className="font-medium text-brand-700 hover:underline"
                                   >
                                        {r.invoice}
                                   </a>
                              ) : (
                                   '–'
                              ),
                    },
                    {
                         id: 'where',
                         header: copy.columns.where,
                         cell: (r) => r.table || (r.eatIn ? copy.dineIn : copy.takeaway),
                    },
                    {
                         id: 'method',
                         header: copy.columns.method,
                         cell: (r) =>
                              r.kind === 'refund'
                                   ? `${copy.refund} · ${methods[r.method]}`
                                   : methods[r.method],
                    },
                    {
                         id: 'amount',
                         header: copy.columns.amount,
                         align: 'right',
                         cell: (r) => (
                              <span
                                   className={cn(
                                        'font-semibold',
                                        r.amount < 0 ? 'text-error' : 'text-ink',
                                   )}
                              >
                                   {r.amount < 0 ? `−${money(-r.amount)}` : money(r.amount)}
                              </span>
                         ),
                    },
               ]}
          />
     )
}
